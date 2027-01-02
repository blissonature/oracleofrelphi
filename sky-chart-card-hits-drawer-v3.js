// Card Hits: Rulers (governance) and Houses (decan distribution).
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyCardHitsStructureV3)return;
window.__relphiSkyCardHitsStructureV3=true;
window.__relphiSkyCardHitsDrawerV1=true;
window.__relphiSkyCardTabsV1=true;

const NS='http://www.w3.org/2000/svg';
const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'},LIBRARY_KEY='relphiSkyLibraryV1';
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const SIGN_RULERS=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const RULERS=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn'];
const RULER_SIGNS={Sun:['Leo'],Moon:['Cancer'],Mercury:['Gemini','Virgo'],Venus:['Taurus','Libra'],Mars:['Aries','Scorpio'],Jupiter:['Sagittarius','Pisces'],Saturn:['Capricorn','Aquarius']};
const DECAN_CARDS=[['two_of_wands','three_of_wands','four_of_wands'],['five_of_pentacles','six_of_pentacles','seven_of_pentacles'],['eight_of_swords','nine_of_swords','ten_of_swords'],['two_of_cups','three_of_cups','four_of_cups'],['five_of_wands','six_of_wands','seven_of_wands'],['eight_of_pentacles','nine_of_pentacles','ten_of_pentacles'],['two_of_swords','three_of_swords','four_of_swords'],['five_of_cups','six_of_cups','seven_of_cups'],['eight_of_wands','nine_of_wands','ten_of_wands'],['two_of_pentacles','three_of_pentacles','four_of_pentacles'],['five_of_swords','six_of_swords','seven_of_swords'],['eight_of_cups','nine_of_cups','ten_of_cups']];
const PLANET_FALLBACK={Sun:'the_sun',Moon:'the_high_priestess',Mercury:'the_magician',Venus:'the_empress',Mars:'the_tower',Jupiter:'wheel_of_fortune',Saturn:'the_world'};
const ALIASES={sun:'Sun',moon:'Moon',mercury:'Mercury',venus:'Venus',mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',uranus:'Uranus',neptune:'Neptune',pluto:'Pluto',asc:'Ascendant',rising:'Ascendant',ascendant:'Ascendant',dsc:'Descendant',descendant:'Descendant',mc:'Midheaven',midheaven:'Midheaven',ic:'Imum Coeli','north-node':'North Node','north node':'North Node',node:'North Node','south-node':'South Node','south node':'South Node',chiron:'Chiron',lilith:'Lilith',vertex:'Vertex','part-of-fortune':'Part of Fortune','part of fortune':'Part of Fortune',fortune:'Part of Fortune'};
const state={A:{tab:'rulers',focus:null,network:false},B:{tab:'rulers',focus:null,network:false}};
const FINGERPRINT_COLORS=['#e53935','#f06b32','#f39a2e','#f5be3d','#f1dc43','#a9cf46','#43a85b','#2ca69b','#3285c7','#5961c8','#8c4fb4','#bd438e'];
let queued=false,savedObserver=null,priorFoundationFocus=null;
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>((Number(v)%360)+360)%360;
const canonical=v=>String(v||'').trim().toLowerCase().replace(/_/g,'-').replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'');
function json(key,fallback=null){try{const raw=window.RelphiSkyWorkingStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch(_){return fallback}}
function read(slot){return json(KEYS[slot])}
function profile(p){return p?.calcProfile&&typeof p.calcProfile==='object'?p.calcProfile:{}}
function source(p){if(!p||typeof p!=='object')return[];const raw=[p.placements,p.positions,p.points,p.bodies].find(v=>v&&typeof v==='object')||p;if(Array.isArray(raw))return raw.map((v,i)=>[String(v?.name||v?.label||v?.id||i),v]);return Object.entries(raw).filter(([k,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&!/^(calcProfile|metadata|profile|location|notes|houseCusps|cusps|houses)$/i.test(k))}
function longitude(v){if(Number.isFinite(Number(v?.longitude)))return norm(v.longitude);const i=SIGNS.findIndex(s=>s.toLowerCase()===String(v?.sign||v?.zodiac||'').trim().toLowerCase());return i<0?NaN:norm(i*30+Number(v?.degree||v?.degrees||0)+Number(v?.minute||v?.minutes||0)/60+Number(v?.second||v?.seconds||0)/3600)}
function bodyName(k,v){for(const candidate of[v?.name,v?.label,v?.body,v?.planet,v?.point,v?.id,v?.glyphId,k]){if(candidate==null)continue;const raw=String(candidate).trim(),id=raw.toLowerCase().replace(/_/g,'-').replace(/\s+/g,' '),compact=id.replace(/[\s-]+/g,'');if(ALIASES[id])return ALIASES[id];if(ALIASES[compact])return ALIASES[compact];const entry=window.RelphiGlyphRegistry?.resolve?.(raw)||window.RelphiGlyphRegistry?.get?.(raw);if(entry?.name)return entry.name}return String(k||'Placement')}
function records(p){return source(p).map(([k,v],i)=>{const lon=longitude(v);if(!Number.isFinite(lon))return null;const si=Math.floor(lon/30),within=lon-si*30,degree=Math.floor(within),minute=Math.floor((within-degree)*60+1e-8),h=Number(v?.house??v?.houseNumber??v?.house_number);const body=bodyName(k,v);return{id:`${i}:${k}`,key:k,item:v,body,canonical:canonical(body),value:lon,signIndex:si,sign:SIGNS[si],degree,minute,house:Number.isFinite(h)&&h>=1&&h<=12?Math.trunc(h):null,decan:Math.min(2,Math.floor(degree/10))}}).filter(Boolean)}
function cards(){return Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[]}
function values(v){return String(v||'').split(',').map(x=>x.trim()).filter(Boolean)}
function byId(id){return cards().find(c=>c.card_id===id||c.stable_symbol_id===id)||null}
function planetCard(planet){return cards().find(c=>c.arcana==='Major'&&values(c.astrology?.planet).includes(planet))||byId(PLANET_FALLBACK[planet])}
function decanCard(si,d){return byId(DECAN_CARDS[si]?.[d])}
function cardName(c){return String(c?.name||c?.title||c?.card_name||c?.card_id||'Card').replace(/_/g,' ')}
function thumb(c,w=48,h=null,q=60){if(!c)return'';const id=encodeURIComponent(c.card_id||c.stable_symbol_id||''),src=new URL(`assets/tarot/rws/${id}.webp`,document.baseURI).href,u=new URL('https://wsrv.nl/');if(w!==null&&w!==undefined&&w!==''&&Number.isFinite(Number(w)))u.searchParams.set('w',String(w));if(h!==null&&h!==undefined&&h!==''&&Number.isFinite(Number(h))){u.searchParams.set('h',String(h));u.searchParams.set('fit','contain')}u.searchParams.set('output','webp');u.searchParams.set('q',String(q));return u.href}
function fingerprintCardSrc(c){if(!c)return'';const id=encodeURIComponent(c.card_id||c.stable_symbol_id||'');return new URL(`assets/tarot/rws/${id}.webp`,document.baseURI).href}
function asc(list){return list.find(r=>['ascendant','asc','rising'].includes(r.canonical))||null}
function planetRecord(list,p){return list.find(r=>r.canonical===canonical(p))||null}
function calculationPoints(sky){
  const seen=new Set();
  return records(sky).filter(r=>{
    if(seen.has(r.canonical)||!window.RelphiGlyphRegistry?.resolve?.(r.body))return false;
    if((r.item.longitude==null||r.item.longitude==='')&&!String(r.item.sign||r.item.zodiac||'').trim())return false;
    seen.add(r.canonical);return true;
  }).map(r=>({id:r.canonical,name:r.body,longitude:r.value,source:r.item.source,house:r.house}));
}
function calculationHouse(sky,value){
  if(profile(sky).timeUnknown===true)return null;
  const pr=profile(sky);
  for(const raw of[pr.houseCusps,pr.cusps,sky?.houseCusps,sky?.cusps,sky?.houses]){
    const c=numericCusps(raw);if(c)return houseFor(value,c);
  }
  return null;
}
function annualProfection(sky,age){
  const rising=asc(records(sky));
  if(!rising || sky.calcProfile?.timeUnknown)throw new Error('Annual profections require a known Ascendant.');
  const index=(rising.signIndex+age)%12;
  return {house:age%12+1,sign:SIGNS[index],lord:SIGN_RULERS[index]};
}
function chartRuler(list){const a=asc(list);return a?SIGN_RULERS[a.signIndex]||'':''}
function chartRulerInfo(p){const base=records(p),ruler=chartRuler(base);if(!ruler)return null;const c=cusps(p,base),list=housed(base,c),pr=planetRecord(list,ruler),si=pr?.signIndex,house=Number(pr?.house);return{ruler,card:planetCard(ruler),signIndex:Number.isFinite(si)?si:null,sign:Number.isFinite(si)?SIGNS[si]:'',house:Number.isInteger(house)&&house>=1&&house<=12?house:null,list}}
function numericCusps(raw){if(!raw)return null;let a=null;if(Array.isArray(raw))a=raw.map(v=>Number(typeof v==='object'?(v.longitude??v.value??v.degree):v));else if(typeof raw==='object'){const keyed=[];for(let h=1;h<=12;h++){const v=raw[h]??raw[String(h)]??raw[`h${h}`]??raw[`house${h}`];keyed.push(Number(typeof v==='object'?(v?.longitude??v?.value??v?.degree):v))}a=keyed.every(Number.isFinite)?keyed:Object.values(raw).map(v=>Number(typeof v==='object'?(v?.longitude??v?.value??v?.degree):v)).filter(Number.isFinite)}return a&&a.length>=12&&a.slice(0,12).every(Number.isFinite)?a.slice(0,12).map(norm):null}
function cusps(p,list=records(p)){const pr=profile(p);for(const raw of[pr.houseCusps,pr.cusps,p?.houseCusps,p?.cusps,p?.houses]){const c=numericCusps(raw);if(c)return c}const a=asc(list);if(!a)return null;const system=String(pr.houseSystem||p?.houseSystem||'whole-sign').toLowerCase(),start=system.includes('whole')?Math.floor(a.value/30)*30:a.value;return Array.from({length:12},(_,i)=>norm(start+i*30))}
function houseFor(lon,c){if(!c)return null;for(let i=0;i<12;i++){const start=norm(c[i]),end=norm(c[(i+1)%12]),span=norm(end-start)||360,offset=norm(lon-start);if(offset<span)return i+1}return null}
function housed(list,c){return list.map(r=>r.house?r:{...r,house:houseFor(r.value,c)})}
function ruledHouses(ruler,c){if(!c)return[];return c.map((lon,i)=>({house:i+1,signIndex:Math.floor(norm(lon)/30),sign:SIGNS[Math.floor(norm(lon)/30)]})).filter(x=>SIGN_RULERS[x.signIndex]===ruler)}
function ruledPlacements(ruler,list){return list.filter(r=>SIGN_RULERS[r.signIndex]===ruler)}
function signRuler(sign){const index=SIGNS.findIndex(s=>s.toLowerCase()===String(sign).toLowerCase());return SIGN_RULERS[index]||''}
function rulerDetails(ruler,list,c){const houses=ruledHouses(ruler,c),houseNumbers=new Set(houses.map(h=>h.house));return {signs:RULER_SIGNS[ruler]||[],houses,placements:ruledPlacements(ruler,list),housePlacements:list.filter(r=>houseNumbers.has(r.house)),pr:planetRecord(list,ruler),card:planetCard(ruler)}}
// A functional graph: every placed body has exactly one traditional sign dispositor.
// Only the seven traditional rulers are eligible as destinations; other bodies are leaves.
function dispositorModel(list){
  const placed=new Map(list.map(r=>[r.canonical,r]));
  const origins=new Map(RULERS.map(name=>[canonical(name),name]));
  for(const r of list)if(!origins.has(r.canonical))origins.set(r.canonical,r.body);
  const chains=Array.from(origins,([id,name])=>{
    const path=[name],ids=[id],seen=new Map([[id,0]]);
    let current=id,direct=null,terminal=[],kind='unavailable';
    for(;;){
      const record=placed.get(current),next=record?SIGN_RULERS[record.signIndex]:null;
      if(!next){terminal=[path[path.length-1]];break}
      if(direct===null)direct=next;
      const key=canonical(next);
      if(key===current){kind='final';terminal=[next];break}
      if(seen.has(key)){
        terminal=path.slice(seen.get(key));
        kind=terminal.length===2?'mutual':'cycle';
        path.push(next);break;
      }
      seen.set(key,path.length);ids.push(key);path.push(next);current=key;
    }
    return{id,name,placed:placed.has(id),direct,path,ids,terminal,kind};
  });
  const groups=new Map();
  for(const chain of chains.filter(c=>c.placed)){
    const key=chain.kind+':'+chain.terminal.slice().sort().join('|');
    if(!groups.has(key))groups.set(key,{kind:chain.kind,terminal:chain.terminal,chains:[]});
    groups.get(key).chains.push(chain);
  }
  return {chains,groups:Array.from(groups.values())};
}
function dispositorLabel(chain){
  if(!chain)return 'Unavailable';
  const {kind,path,terminal}=chain;
  const route=kind==='mutual'?path.slice(0,-2).join(' → ')+' ⇄ '+path[path.length-2]:path.join(' → ');
  const suffix=kind==='final'?'Final dispositor: '+terminal[0]:kind==='mutual'?'Mutual reception':kind==='cycle'?'Rulership cycle':'Missing placement: '+terminal[0];
  return route+' · '+suffix;
}
function rulerSnapshot(slot){
  const p=read(slot);if(!p)return null;
  const base=records(p),unknown=profile(p).timeUnknown===true,c=unknown?null:cusps(p,base),list=housed(base,c),chart=unknown?'':chartRuler(list);
  const forCopy=r=>({name:r.body,coordinate:placementCoord(r),house:unknown?null:r.house});
  const disposition=dispositorModel(list);
  return {chart,unknown,disposition,rulers:[...(chart?[chart]:[]),...RULERS.filter(r=>r!==chart)].map(ruler=>{
    const {signs,houses,placements,housePlacements,pr,card}=rulerDetails(ruler,list,c);
    return {ruler,card:cardName(card),position:pr?forCopy(pr):null,signs,houses,placements:placements.map(forCopy),housePlacements:housePlacements.map(forCopy)};
  })};
}
function coord(r){return`${r.degree}°${String(r.minute).padStart(2,'0')}′ ${r.sign}${r.house?` · H${r.house}`:''}`}
function intersects(dStart,hStart,hEnd){const end=hEnd>hStart?hEnd:hEnd+360;for(const shift of[0,360]){const s=dStart+shift;if(Math.max(s,hStart)<Math.min(s+10,end)-1e-7)return true}return false}
function houseDecans(p){const base=records(p),c=cusps(p,base);if(!c)return[];const list=housed(base,c),hits=new Map();list.forEach(r=>{if(!r.house)return;const k=`${r.house}|${r.signIndex}:${r.decan}`;if(!hits.has(k))hits.set(k,[]);hits.get(k).push(r)});return Array.from({length:12},(_,i)=>{const house=i+1,start=norm(c[i]),next=norm(c[(i+1)%12]),end=next>start?next:next+360,out=[];for(let d=0;d<36;d++){const ds=d*10;if(!intersects(ds,start,end))continue;const si=Math.floor(d/3),decan=d%3,key=`${si}:${decan}`;const placements=hits.get(`${house}|${key}`)||[];out.push({signIndex:si,decan,key,card:decanCard(si,decan),count:placements.length,placements})}return{house,cusp:start,signIndex:Math.floor(start/30),sign:SIGNS[Math.floor(start/30)],cards:out}})}
function library(){const list=window.RelphiSkySavedSkyIdentity?.library?.()||json(LIBRARY_KEY,[]);return Array.isArray(list)?list:[]}
function recordRef(r){return String(r?.id||r?.savedSkyId||r?.metadata?.savedSkyId||`legacy:${String(r?.name||'').trim().toLowerCase()}`)}
function fingerprintColor(index){const shared=window.RelphiSkyWheelSpec?.COLORS,palette=Array.isArray(shared)&&shared.length>=12?shared:FINGERPRINT_COLORS,n=Math.trunc(Number(index));return n>=0&&n<12?palette[n]:'#777'}

// Card Hits reuses the same canonical uncircled glyph masters as Relationships.
// The complete authored artboard is uniformly scaled by the host box; no circle,
// refit, or section-specific glyph geometry is introduced here.
function signIdentity(index){const i=Number(index);return Number.isFinite(i)&&SIGNS[i]?SIGNS[i].toLowerCase():''}
function glyphMarkup(index,className='sky-card-inline-glyph'){const id=signIdentity(index);return id?`<span class="${className}" data-relphi-card-sign="${id}" aria-hidden="true"></span>`:''}
function hydrateCanonicalGlyphs(scope){
  const registry=window.RelphiGlyphRegistry,templates=window.RelphiRelationshipGlyphTemplates;
  if(!registry||!templates?.clone||!scope?.querySelectorAll)return;
  window.RelphiGlyphIntegrity?.assert?.();
  scope.querySelectorAll('[data-relphi-card-sign]').forEach(host=>{
    if(host.dataset.relphiCardSignHydrated==='true'||host.dataset.relphiCardSignHydrated==='pending')return;
    const id=host.dataset.relphiCardSign,entry=registry.get?.(id)||registry.resolve?.(id);
    if(!entry)return;
    host.dataset.relphiCardSignHydrated='pending';host.replaceChildren();
    Promise.resolve(templates.clone(entry.id,'#111111')).then(svg=>{
      if(!svg)throw new Error('Canonical uncircled glyph template unavailable: '+entry.id);
      svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      svg.dataset.cardHitsCanonicalForm='uncircled';
      host.replaceChildren(svg);
      host.dataset.relphiCardSignHydrated='true';
    }).catch(error=>{host.dataset.relphiCardSignHydrated='error';console.error('[Sky Chart] Canonical uncircled Card Hits glyph failed',entry.id,error)});
  });
}
const RELATIONSHIP_GLYPH_DISPLAY_SIZE=38;
const RELATIONSHIP_GLYPH_RADIUS=19;
function glyphHost(id,className='sky-card-house-detail-glyph',color=''){
  const host=document.createElement('span');host.className=className;host.dataset.relphiHouseGlyph=String(id||'').toLowerCase();if(color)host.dataset.relphiHouseGlyphColor=color;host.setAttribute('aria-hidden','true');return host;
}
function relationshipMatchedRadius(host){
  const rectWidth=host?.getBoundingClientRect?.().width||0;
  const cssWidth=parseFloat(getComputedStyle(host).width)||0;
  const displaySize=rectWidth||cssWidth||RELATIONSHIP_GLYPH_DISPLAY_SIZE;
  return RELATIONSHIP_GLYPH_RADIUS*(RELATIONSHIP_GLYPH_DISPLAY_SIZE/displaySize);
}
function hydrateHouseGlyphs(scope){
  const registry=window.RelphiGlyphRegistry,component=window.RelphiGlyphComponent;if(!registry||!component?.createBubble||!scope?.querySelectorAll)return;
  const pending=[...scope.querySelectorAll('[data-relphi-house-glyph]')].filter(host=>host.dataset.relphiHouseGlyphHydrated!=='true').map(host=>{
    const id=host.dataset.relphiHouseGlyph,entry=registry.get?.(id)||registry.resolve?.(id),inscribed=host.dataset.inscribed==='true';
    return {host,entry,inscribed,radius:inscribed?RELATIONSHIP_GLYPH_RADIUS:relationshipMatchedRadius(host)};
  });
  pending.forEach(({host,entry,inscribed,radius})=>{
    if(!entry)return;
    host.dataset.relphiHouseGlyphHydrated='true';host.replaceChildren();
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox',inscribed?'-21 -21 42 42':'-32 -32 64 64');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');host.appendChild(svg);
    try{
      const bubble=component.createBubble(svg,entry.id,{radius,padding:1,color:host.dataset.relphiHouseGlyphColor||'#111111',fill:'#ffffff'});
      if(!inscribed&&bubble.circle){bubble.circle.style.opacity='0';bubble.circle.setAttribute('aria-hidden','true')}
      Promise.resolve(bubble.ready).catch(error=>{host.dataset.relphiHouseGlyphHydrated='error';console.error('[Sky Chart] Canonical House Card Hits glyph failed',entry.id,error)});
    }catch(error){host.dataset.relphiHouseGlyphHydrated='error';console.error('[Sky Chart] Canonical House Card Hits glyph failed',entry.id,error)}
  });
}

function houseMedallionMarkup(house){const n=Math.trunc(Number(house));return n>=1&&n<=12?`<span class="relphi-house-medallion" data-house="${n}" data-card-house-source-medallion="${n}">${n}</span>`:''}
function hydrateHouseMedallions(scope){
  const api=window.RelphiHouseMedallion;if(!api?.create||!scope?.querySelectorAll)return;
  scope.querySelectorAll('[data-card-house-source-medallion]').forEach(host=>{const house=Number(host.dataset.cardHouseSourceMedallion);if(house>=1&&house<=12)api.create(house,'',false,host)});
}

function styles(){if(document.getElementById('skyCardHitsStructureV3Styles'))return;const s=document.createElement('style');s.id='skyCardHitsStructureV3Styles';s.textContent=`
.sky-card-hits-structure{--sky-card-house-glyph-size:30px;--sky-card-house-detail-glyph-size:32px}
.sky-card-hits-structure .sky-card-house-toggle-glyph,.sky-card-hits-structure .sky-card-house-detail-glyph{display:inline-grid;place-items:center;flex:0 0 var(--card-glyph-size);width:var(--card-glyph-size);height:var(--card-glyph-size);margin:0;vertical-align:middle}
.sky-card-house-toggle-glyph{--card-glyph-size:var(--sky-card-house-glyph-size)}
.sky-card-house-detail-glyph{--card-glyph-size:var(--sky-card-house-detail-glyph-size)}
.sky-card-hits-structure :is(.sky-card-house-toggle-glyph,.sky-card-house-detail-glyph) svg{display:block;width:100%;height:100%;overflow:visible}
@media(max-width:520px){.sky-card-hits-structure{--sky-card-house-glyph-size:29px;--sky-card-house-detail-glyph-size:31px}}
.sky-card-hits-structure{--accent:var(--slot-color,#655d56);display:grid;gap:1rem;padding:14px 12px 20px;min-width:0}
.sky-card-hits-structure-toolbar{display:grid;grid-template-columns:minmax(0,1fr) var(--relphi-icon-control-size,34px);align-items:center;gap:8px;width:min(100%,calc(360px + var(--relphi-icon-control-size,34px) + 8px));min-width:0}
.sky-card-hits-structure-toolbar>.sky-card-hits-structure-tabs{width:100%}
.sky-card-chart-ruler-placeholder{position:relative;display:grid;place-items:center;width:72px;aspect-ratio:3/5;border:1px solid rgba(31,27,24,.14);background:rgba(255,255,255,.42);box-shadow:0 1px 4px rgba(31,27,24,.05)}.sky-card-chart-ruler-question{font:300 3rem/1 Georgia,serif;color:rgba(31,27,24,.28)}.sky-card-time-unknown-note{color:#81776e;font:750 .58rem/1.25 system-ui,sans-serif}.sky-card-time-unknown-panel{display:grid;gap:.35rem;padding:1rem;border:1px solid rgba(31,27,24,.12);border-radius:10px;background:#fffdf8;color:#5f574f;font:700 .68rem/1.35 system-ui,sans-serif}.sky-card-time-unknown-panel strong{color:#29231e;font-size:.76rem}
/* Core shows jurisdiction, not planetary residence. Full keeps its existing gallery. */
.sky-core-ruler-list{--core-planet-size:44px;--core-jurisdiction-size:24px;display:grid;gap:5px;min-width:0}
.sky-core-ruler-item{min-width:0;border:1px solid rgba(31,27,24,.15);border-radius:9px;background:#fff}
.sky-core-ruler-item.is-active{border-color:#655d56;background:#fffdf8}
.sky-core-ruler-trigger{appearance:none;display:grid;grid-template-columns:var(--core-planet-size) minmax(0,1fr) 12px;align-items:center;gap:8px;width:100%;min-width:0;padding:8px;border:0;border-radius:8px;background:transparent;color:#211d19;text-align:left;cursor:pointer}
.sky-core-ruler-trigger:hover,.sky-core-ruler-trigger:focus-visible{background:#f5f0e9}
.sky-core-ruler-trigger:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.sky-core-ruler-trigger>.sky-card-inline-glyph{--card-inline-glyph-size:var(--core-planet-size);justify-self:center;align-self:center}
.sky-core-ruler-summary{display:grid;gap:5px;min-width:0}
.sky-core-ruler-title{display:flex;flex-wrap:wrap;align-items:center;gap:4px 7px;font:850 .76rem/1.2 system-ui,sans-serif}
.sky-core-chart-ruler-tag{color:#655d56;font:750 .55rem/1.2 system-ui,sans-serif}
.sky-core-ruler-jurisdictions{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;min-width:0}
.sky-core-ruler-jurisdiction{display:grid;grid-template-columns:var(--core-jurisdiction-size) var(--core-jurisdiction-size) minmax(0,1fr);align-items:center;gap:5px;min-width:0;color:#413a34;font:750 .68rem/1.2 system-ui,sans-serif}
.sky-core-ruler-jurisdiction .sky-card-inline-glyph{--card-inline-glyph-size:var(--core-jurisdiction-size)}
.sky-core-ruler-jurisdiction .relphi-house-medallion{width:var(--core-jurisdiction-size);height:var(--core-jurisdiction-size)}
.sky-core-ruler-chevron{width:7px;height:7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);justify-self:center}
.sky-core-ruler-trigger[aria-expanded="true"] .sky-core-ruler-chevron{transform:rotate(225deg)}
.sky-core-ruler-expanded{display:grid;grid-template-columns:56px minmax(0,1fr);align-items:start;gap:9px;padding:9px 8px;border-top:1px solid rgba(31,27,24,.12)}
.sky-core-ruler-major{min-width:0}
.sky-core-ruler-major img,.sky-core-ruler-sign-art{display:block;width:100%;aspect-ratio:3/5;object-fit:contain}
.sky-core-ruler-sign-list{display:grid;gap:7px;min-width:0}
.sky-core-ruler-sign-row{display:grid;grid-template-columns:30px minmax(0,1fr);align-items:center;gap:6px}

.sky-card-chart-ruler-stage{display:grid;justify-items:center;gap:.34rem;margin:.2rem 0 1.15rem;padding:0;border:0;background:transparent;box-shadow:none}.sky-card-chart-ruler-role{display:block;margin:0;color:#6b625b;font:850 .54rem/1 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}.sky-card-chart-ruler-stage>.sky-card-ruler{padding:.08rem .42rem .16rem}.sky-card-chart-ruler-stage>.sky-card-ruler .sky-card-ruler-art{--ruler-art-width:72px;--ruler-stack-box-width:72px}.sky-card-chart-ruler-stage>.sky-card-ruler .sky-card-ruler-name{font-size:.72rem;font-weight:900}.sky-card-rulers-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-flow:row;gap:.8rem;align-items:start}.sky-card-ruler{appearance:none;position:relative;display:grid;gap:.42rem;justify-items:center;min-width:0;padding:.6rem .42rem .5rem;border:0;border-radius:0;background:transparent;color:#211d19;cursor:pointer;transition:opacity .15s ease,transform .15s ease}.sky-card-ruler:hover{opacity:.82}.sky-card-ruler:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.sky-card-ruler.is-active{background:color-mix(in srgb,var(--accent) 5%,transparent)}.sky-card-ruler:active{transform:translateY(1px)}.sky-card-ruler-rail-stack{position:relative;display:grid;grid-template-columns:1fr;gap:0;place-items:center;width:var(--ruler-stack-box-width,var(--ruler-art-width,64px));height:auto;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible}.sky-card-ruler-rail-stack>img{display:block;width:var(--ruler-art-width,64px);height:auto;object-fit:contain;border:0;border-radius:0;box-shadow:none;clip-path:none}.sky-card-ruler-rail{display:block;width:var(--ruler-art-width,64px);height:var(--ruler-rail-height,4px);border:0;border-radius:0;outline:0;box-shadow:none;pointer-events:none}.sky-card-ruler-rail-sign{background:var(--ruler-sign-color,#777)}.sky-card-ruler-rail-house{background:var(--ruler-house-color,#777)}.sky-card-ruler-art{--ruler-art-width:64px;--ruler-stack-box-width:64px;--ruler-rail-height:4px}.sky-card-ruler-name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:850 .65rem/1.15 system-ui,sans-serif}
.sky-card-ruler-detail{display:grid;grid-column:1/-1;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:0;padding:0;width:100%;min-width:0;box-sizing:border-box;border:1px solid rgba(31,27,24,.13);border-top:4px solid var(--ruler-focus-color,#655d56);border-radius:12px;background:#fff;overflow:hidden;box-shadow:0 2px 8px rgba(31,27,24,.035)}.sky-card-ruler-detail>.sky-card-ruler{align-self:start;margin:9px 0 9px 5px}.sky-card-ruler-detail>.sky-card-ruler.is-active{background:transparent}.sky-card-ruler-detail-body{display:grid;min-width:0;align-self:stretch;border-left:1px solid rgba(31,27,24,.09)}.sky-card-ruler-detail-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;min-height:50px;padding:9px 10px;border-bottom:1px solid rgba(31,27,24,.1);background:#fff}.sky-card-ruler-detail-title{display:grid;gap:3px;min-width:0}.sky-card-ruler-detail-kicker{color:#81776e;font:900 .49rem/1 system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase}.sky-card-ruler-detail-head h4{min-width:0;margin:0;color:#211d19;font:900 .82rem/1.14 system-ui,sans-serif}.sky-card-ruler-head-placement{display:flex;align-items:center;justify-content:flex-end;gap:4px;flex:0 1 auto;min-width:0;color:#655d56;font:800 .57rem/1.2 system-ui,sans-serif;font-variant-numeric:tabular-nums}.sky-card-ruler-head-placement>.sky-card-inline-glyph{flex-basis:18px;width:18px;height:18px}.sky-card-ruler-head-placement>.relphi-house-medallion{flex:0 0 18px}.sky-card-ruler-sections{display:grid;gap:0;background:#fffdf8}.sky-card-ruler-section{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;align-items:start;padding:9px 10px;border-bottom:1px solid rgba(31,27,24,.09)}.sky-card-ruler-section h5{margin:0;color:#81776e;font:900 .54rem/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.075em}.sky-card-ruler-list{display:flex;flex-wrap:wrap;gap:5px;margin:0;padding:0;list-style:none;overflow:visible;max-height:none}.sky-card-ruler-list li{position:relative;display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:4px 7px 4px 9px;border:1px solid rgba(31,27,24,.12);border-radius:9px;background:#fff;color:#413a34;font:800 .6rem/1.2 system-ui,sans-serif;overflow:hidden}.sky-card-ruler-color-bar{position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--ruler-item-color,#777)}.sky-card-ruler-list li>.relphi-house-medallion{flex:0 0 18px}.sky-card-ruler-house-sign{display:inline-flex;align-items:center;gap:3px}.sky-card-ruler-list-placements{display:grid;grid-template-columns:1fr;width:100%}.sky-card-ruler-list-placements li{display:grid;grid-template-columns:minmax(0,1fr) 18px;align-items:center;column-gap:6px;width:100%;box-sizing:border-box;min-height:38px;padding:5px 7px 5px 10px}.sky-card-ruler-placement-main{display:grid;gap:2px;min-width:0}.sky-card-ruler-placement-main>strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#29231e;font-size:.62rem}.sky-card-ruler-placement-main>span{display:flex;align-items:center;gap:3px;min-width:0;color:#6f665f;font:750 .54rem/1.15 system-ui,sans-serif}.sky-card-ruler-placement-main .sky-card-inline-glyph{flex-basis:18px;width:18px;height:18px}.sky-card-ruler-empty{color:#81776e;font-weight:700}.sky-card-inline-glyph{display:inline-grid;place-items:center;flex:0 0 var(--card-inline-glyph-size,18px);width:var(--card-inline-glyph-size,18px);height:var(--card-inline-glyph-size,18px);color:#111;overflow:visible}.sky-card-ruler-clear{appearance:none;justify-self:start;margin:9px 10px 10px;min-height:28px;padding:0 10px;border:1px solid rgba(31,27,24,.16);border-radius:999px;background:#fff;color:#3f3934;box-shadow:0 1px 3px rgba(31,27,24,.04);cursor:pointer;font:850 .61rem/1 system-ui,sans-serif}.sky-card-ruler-clear:hover,.sky-card-ruler-clear:focus-visible{outline:none;border-color:#6b625a;background:#fffdfa}@media(max-width:420px){.sky-card-ruler-section{gap:5px;padding:8px 9px}.sky-card-ruler-detail-head{padding:8px 9px;align-items:flex-start}.sky-card-ruler-head-placement{max-width:46%;flex-wrap:wrap}.sky-card-ruler-clear{margin:8px 9px 9px}}
.sky-card-houses{display:grid;gap:.8rem;min-width:0}.sky-card-house-row{display:grid;grid-template-columns:minmax(0,1fr);gap:.65rem;align-items:start;min-width:0;padding:.8rem .75rem;border:1px solid rgba(31,27,24,.11);border-radius:.95rem;background:#fffdfa}.sky-card-house-label{display:flex;align-items:center;justify-content:space-between;gap:.55rem;min-width:0}.sky-card-house-label>.relphi-house-medallion{flex:0 0 18px}.sky-card-house-label span{color:#665c54;font:720 .6rem/1.25 system-ui,sans-serif}.sky-card-house-label>span:last-child{display:flex;align-items:center;justify-content:flex-end;gap:.3rem;min-width:0}.sky-card-house-decans{display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:.6rem;align-items:start;justify-content:stretch;width:100%;min-width:0;overflow:visible;padding:.05rem 0}.sky-card-house-decan{display:grid;justify-items:center;gap:.34rem;min-width:0}.sky-card-house-decan-art{position:relative;display:grid;place-items:center;width:62px;height:auto;max-width:100%;border:0!important;outline:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;overflow:visible!important}.sky-card-house-art-native{display:block!important;width:100%!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important;object-fit:contain!important;object-position:center!important;border:0!important;outline:0!important;border-radius:0!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important}.sky-card-house-decan-count{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border:0;border-radius:999px;background:var(--accent);color:#fff;box-shadow:none;font:900 8px/1 system-ui,sans-serif}.sky-card-house-decan-count.is-zero{background:#8e867f;opacity:.78}.sky-card-house-decan-label{display:flex;align-items:center;justify-content:center;gap:.18rem;min-height:24px;max-width:100%;padding:.15rem .1rem;color:#5f554d;font:760 .52rem/1.05 system-ui,sans-serif;text-align:center;white-space:nowrap}.sky-card-house-decan-label .sky-card-inline-glyph{flex-basis:18px;width:18px;height:18px;color:#111}
.sky-card-ruler-fingerprint{--ruler-art-width:24px;--ruler-stack-box-width:34px;--ruler-rail-height:3px}.sky-card-inline-glyph svg{display:block;width:var(--card-inline-glyph-size,18px)!important;height:var(--card-inline-glyph-size,18px)!important;min-width:var(--card-inline-glyph-size,18px)!important;min-height:var(--card-inline-glyph-size,18px)!important;max-width:var(--card-inline-glyph-size,18px)!important;max-height:var(--card-inline-glyph-size,18px)!important;overflow:visible!important;transform:none!important}
html[data-sky-card-ruler-focus] #skyFoundationWheelMount [data-layer="placements"] [data-sky][data-placement].sky-card-ruler-dim,html[data-sky-card-ruler-focus] #skyFoundationWheelMount [data-layer="leaders"] [data-sky][data-placement].sky-card-ruler-dim{opacity:.16!important}html[data-sky-card-ruler-focus] #skyFoundationWheelMount .sky-card-ruler-kept{opacity:1!important;filter:drop-shadow(0 0 2px rgba(0,0,0,.22))}html[data-sky-card-ruler-focus] #skyFoundationWheelMount [data-interactive="sign"].sky-card-ruler-sign,html[data-sky-card-ruler-focus] #skyFoundationWheelMount [data-focus-piece="house"].sky-card-ruler-sign,html[data-sky-card-ruler-focus] #skyFoundationWheelMount [data-interactive="house"].sky-card-ruler-sign{opacity:1!important;filter:brightness(1.08) saturate(1.2) drop-shadow(0 0 2px rgba(0,0,0,.25))}.sky-card-ruler-hidden{display:none!important}
.sky-card-dispositor-network{margin-top:.65rem;min-width:0;border:1px solid rgba(31,27,24,.13);border-radius:12px;background:#fffdfa;overflow:hidden}
.sky-card-dispositor-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;padding:.65rem .75rem;border:0;background:transparent;color:#413a34;font:800 .72rem/1.25 system-ui,sans-serif;cursor:pointer;text-align:left}
.sky-card-dispositor-groups{display:grid;gap:.5rem;padding:0 .65rem .65rem;min-width:0}.sky-card-dispositor-groups p{margin:0;color:#655d56;font:.66rem/1.4 system-ui,sans-serif}
.sky-card-dispositor-group{display:grid;gap:.4rem;padding:.5rem;border:1px solid rgba(31,27,24,.12);border-radius:9px;min-width:0;background:#fff}
.sky-card-dispositor-group h5{margin:0;color:#51483f;font:800 .68rem/1.3 system-ui,sans-serif;overflow-wrap:anywhere}
.sky-card-dispositor-edges{display:flex;flex-wrap:wrap;gap:.3rem;min-width:0}.sky-card-dispositor-link{max-width:100%;min-width:0;padding:.35rem .45rem;border:1px solid #d9d2c9;border-radius:7px;background:#fff;color:#413a34;text-align:left;white-space:normal;overflow-wrap:anywhere;font:750 .65rem/1.35 system-ui,sans-serif;cursor:pointer}
.sky-card-dispositor-groups .sky-card-dispositor-selected{padding:.45rem .5rem;border-left:3px solid var(--slot-color,#c9211e);background:#f5eee8;color:#413a34;font-weight:800;overflow-wrap:anywhere}.sky-card-dispositor-link[data-dispositor-path=true]{background:#f5eee8;border-color:#b8a49a}.sky-card-dispositor-link[aria-pressed=true]{border-color:var(--slot-color,#c9211e);background:#f5eee8;box-shadow:inset 0 0 0 1px var(--slot-color,#c9211e)}.sky-card-dispositor-link:focus-visible,.sky-card-dispositor-toggle:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
.sky-card-dispositor-leaves{min-width:0;color:#655d56;font:700 .65rem/1.4 system-ui,sans-serif}.sky-card-dispositor-leaves summary{cursor:pointer}.sky-card-dispositor-leaves[open] .sky-card-dispositor-edges{margin-top:.35rem}
@media(max-width:720px){.sky-card-rulers-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:.62rem}.sky-card-ruler-art{--ruler-art-width:58px;--ruler-stack-box-width:58px}.sky-card-house-row{gap:.6rem;padding:.75rem .68rem}.sky-card-house-decans{grid-template-columns:repeat(auto-fit,minmax(58px,1fr));gap:.55rem}.sky-card-ruler-section{grid-template-columns:1fr;gap:.35rem}.sky-card-ruler-section h5{margin:0}.sky-card-ruler-detail-head{align-items:flex-start;flex-direction:column}.sky-card-ruler-list{width:100%;min-width:0}}
`;document.head.appendChild(s)}
function mount(slot){return window.RelphiSkyCardShell?.get?.(slot)?.cardHits||null}
function open(slot){return!!window.RelphiSkyCardShell?.get?.(slot)?.root?.querySelector(':scope > .sky-card-drawer[data-sky-drawer="card-hits"][open]')}
function rulerCard(p,list,chart,active=false){const card=planetCard(p),record=planetRecord(list,p),sign=record?.signIndex,house=Number(record?.house),hasSign=Number.isFinite(sign),hasHouse=Number.isInteger(house)&&house>=1&&house<=12,style=[hasSign?`--ruler-sign-color:${fingerprintColor(sign)}`:'',hasHouse?`--ruler-house-color:${fingerprintColor(house-1)}`:''].filter(Boolean).join(';');return`<button type="button" class="sky-card-ruler${p===chart?' is-chart-ruler':''}${active?' is-active':''}" data-card-ruler="${esc(p)}" aria-pressed="${active}" aria-expanded="${active}" aria-label="${esc(p)}${p===chart?', chart ruler':''}${hasSign?`, in ${esc(SIGNS[sign])}`:''}${hasHouse?`, house ${house}`:''}.${active?' Collapse ruler focus.':' Show what it rules.'}"><span class="sky-card-ruler-art sky-card-ruler-rail-stack"${style?` style="${style}"`:''}>${hasSign?`<span class="sky-card-ruler-rail sky-card-ruler-rail-sign" data-ruler-card-sign-rail="${sign}" aria-hidden="true"></span>`:''}${card?`<img src="${esc(fingerprintCardSrc(card))}" alt="" loading="lazy" decoding="async" data-card-media="local-ruler-art">`:''}${hasHouse?`<span class="sky-card-ruler-rail sky-card-ruler-rail-house" data-ruler-card-house-rail="${house}" aria-hidden="true"></span>`:''}</span><span class="sky-card-ruler-name">${esc(p)}</span></button>`}
function list(items,empty='None',className=''){return`<ul class="sky-card-ruler-list${className?' '+className:''}">${(items.length?items:[`<span class="sky-card-ruler-empty">${esc(empty)}</span>`]).map(x=>`<li>${x}</li>`).join('')}</ul>`}
function placementCoord(r){return`${r.degree}°${String(r.minute).padStart(2,'0')}′ ${r.sign}`}
function chainButton(chain,active,label=null,pathIds=[]){
  if(!chain.placed)return `<span>${esc(dispositorLabel(chain))}</span>`;
  return `<button type="button" class="sky-card-dispositor-link" data-card-dispositor="${esc(chain.id)}"${pathIds.includes(chain.id)?' data-dispositor-path="true"':''} aria-pressed="${active===chain.id}" aria-label="Highlight ${esc(dispositorLabel(chain))}">${esc(label||dispositorLabel(chain))}</button>`;
}
function dispositorNetwork(slot,model){
  const open=state[slot].network,active=state[slot].focus?.chain,selected=model.chains.find(c=>c.id===active);
  const groupLabel=g=>g.kind==='final'?'Final dispositor · '+g.terminal[0]:g.kind==='mutual'?'Mutual reception · '+g.terminal.join(' ⇄ '):g.kind==='cycle'?'Rulership cycle · '+g.terminal.join(' → ')+' → '+g.terminal[0]:'Unresolved · '+g.terminal[0];
  // One outgoing edge per placement. Groups are the connected components by terminal.
  const groupMarkup=g=>{
    const rulers=g.chains.filter(c=>RULERS.includes(c.name)),other=g.chains.filter(c=>!RULERS.includes(c.name));
    const edge=c=>chainButton(c,active,c.direct===c.name?c.name+' · domicile':c.name+' → '+(c.direct||'Unavailable'),selected?.ids||[]);
    return `<section class="sky-card-dispositor-group"><h5>${esc(groupLabel(g))}</h5><div class="sky-card-dispositor-edges">${rulers.map(edge).join('')}</div>${other.length?`<details class="sky-card-dispositor-leaves"${other.some(c=>c.id===active)?' open':''}><summary>Other placements (${other.length})</summary><div class="sky-card-dispositor-edges">${other.map(edge).join('')}</div></details>`:''}</section>`;
  };
  return `<section class="sky-card-dispositor-network"><button type="button" class="sky-card-dispositor-toggle" data-card-dispositor-network aria-expanded="${open}">Dispositor network <span aria-hidden="true">${open?'−':'+'}</span></button>${open?`<div class="sky-card-dispositor-groups"><p>Select an edge to highlight its full sign-dispositor chain.</p>${selected?`<p class="sky-card-dispositor-selected" role="status">${esc(dispositorLabel(selected))}</p>`:''}${model.groups.map(groupMarkup).join('')||'<p>No placed bodies.</p>'}${active?'<button type="button" class="sky-card-ruler-clear" data-card-ruler-clear>Clear chain focus</button>':''}</div>`:''}</section>`;
}
function rulerDetail(slot,ruler,p,listRecords,c,template,art,selectedSign=null,model=null){
  const {signs,houses,placements,housePlacements,pr,card}=rulerDetails(ruler,listRecords,c);
  const focusColor=pr?fingerprintColor(pr.signIndex):'#655d56',chain=model?.chains.find(c=>c.name===ruler);
  const signItems=signs.map(s=>{const i=SIGNS.indexOf(s),color=fingerprintColor(i);return`<span class="sky-card-ruler-color-bar" style="--ruler-item-color:${color}" aria-hidden="true"></span>${glyphMarkup(i)}<strong${i===selectedSign?' style="text-decoration:underline" aria-current="true"':''}>${esc(s)}</strong>`});
  const houseItems=houses.map(x=>`<span class="sky-card-ruler-color-bar" style="--ruler-item-color:${fingerprintColor(x.house-1)}" aria-hidden="true"></span>${houseMedallionMarkup(x.house)}<span class="sky-card-ruler-house-sign">${glyphMarkup(x.signIndex)}<strong${x.signIndex===selectedSign?' style="text-decoration:underline" aria-current="true"':''}>${esc(x.sign)}</strong></span>`);
  const placementItems=items=>items.map(r=>`<span class="sky-card-ruler-color-bar" style="--ruler-item-color:${fingerprintColor(r.signIndex)}" aria-hidden="true"></span><span class="sky-card-ruler-placement-main"><strong>${esc(r.body)}</strong><span>${glyphMarkup(r.signIndex)}${esc(placementCoord(r))}</span></span>${r.house?houseMedallionMarkup(r.house):''}`);
  const placed=pr?`<span class="sky-card-ruler-head-placement">${glyphMarkup(pr.signIndex)}<span>${esc(placementCoord(pr))}</span>${pr.house?houseMedallionMarkup(pr.house):''}</span>`:'<span class="sky-card-ruler-head-placement">Not placed</span>';
  return`<section class="sky-card-ruler-detail" data-card-ruler-detail="${esc(ruler)}" style="--ruler-focus-color:${focusColor}">${art}<div class="sky-card-ruler-detail-body"><div class="sky-card-ruler-detail-head"><div class="sky-card-ruler-detail-title"><span class="sky-card-ruler-detail-kicker">Ruler focus</span><h4>${esc(cardName(card))} · ${esc(ruler)}</h4></div>${template?'':placed}</div><div class="sky-card-ruler-sections"><section class="sky-card-ruler-section"><h5>Signs</h5>${list(signItems,'None','sky-card-ruler-list-signs')}</section><section class="sky-card-ruler-section"><h5>Houses</h5>${list(houseItems,'None','sky-card-ruler-list-houses')}</section>${template?'':`${chain?`<section class="sky-card-ruler-section"><h5>Direct dispositor</h5><strong>${esc(chain.direct||'Unavailable')}</strong><h5>Dispositor chain</h5>${chainButton(chain,state[slot].focus?.chain)}</section>`:''}<section class="sky-card-ruler-section"><h5>Placements in ruled houses</h5>${list(placementItems(housePlacements),'None','sky-card-ruler-list-placements')}</section><section class="sky-card-ruler-section"><h5>Placements in ruled signs</h5>${list(placementItems(placements),'None','sky-card-ruler-list-placements')}</section>`}</div><button type="button" class="sky-card-ruler-clear" data-card-ruler-clear>Clear ruler focus</button></div></section>`}
// Whole-sign Core uses the same rulership model and canonical glyph/medallion
// hydration as Full, without claiming an actual planetary residence.
function coreRulersView(template){
  const chart=SIGN_RULERS[template.asc],selected=template.ruler;
  const jurisdiction=x=>'<span class="sky-core-ruler-jurisdiction">'+houseMedallionMarkup(x.house)+glyphMarkup(x.signIndex)+esc(x.sign)+'</span>';
  const art=(card,cls='')=>card?'<img class="'+cls+'" src="'+esc(new URL('assets/tarot/rws-export/'+encodeURIComponent(card.card_id)+'.webp',document.baseURI).href)+'" alt="'+esc(cardName(card))+'" decoding="async">':'';
  return '<div class="sky-core-ruler-list">'+RULERS.map(ruler=>{
    const active=ruler===selected,houses=ruledHouses(ruler,template.cusps),isChart=ruler===chart,card=active?planetCard(ruler):null;
    const button='<button type="button" class="sky-core-ruler-trigger" data-card-ruler="'+esc(ruler)+'" aria-expanded="'+active+'" aria-pressed="'+active+'"><span class="sky-card-inline-glyph" data-relphi-card-sign="'+canonical(ruler)+'" aria-hidden="true"></span><span class="sky-core-ruler-summary"><span class="sky-core-ruler-title">'+esc(ruler)+(isChart?'<span class="sky-core-chart-ruler-tag">Chart Ruler</span>':'')+'</span><span class="sky-core-ruler-jurisdictions">'+houses.map(jurisdiction).join('')+'</span></span><span class="sky-core-ruler-chevron" aria-hidden="true"></span></button>';
    const details=active?'<div class="sky-core-ruler-expanded" data-card-ruler-detail="'+esc(ruler)+'"><div class="sky-core-ruler-major">'+art(card)+'</div><div class="sky-core-ruler-sign-list">'+houses.map(x=>{
      const signCard=cards().find(c=>c.arcana==='Major'&&values(c.astrology?.sign).includes(x.sign));
      return '<div class="sky-core-ruler-sign-row">'+art(signCard,'sky-core-ruler-sign-art')+jurisdiction(x)+'</div>';
    }).join('')+'</div></div>':'';
    return '<section class="sky-core-ruler-item'+(active?' is-active':'')+'">'+button+details+'</section>';
  }).join('')+'</div>';
}
function rulersView(slot,p,template=null){if(template)return coreRulersView(template);const base=records(p),c=template?template.cusps:cusps(p,base),listRecords=housed(base,c),unknown=profile(p).timeUnknown===true,chart=template?SIGN_RULERS[template.asc]:unknown?'':chartRuler(listRecords),selected=unknown?'':state[slot].focus?.ruler,model=dispositorModel(listRecords),others=RULERS.filter(r=>r!==chart),tile=r=>{const art=rulerCard(r,listRecords,chart,r===selected);return r===selected?rulerDetail(slot,r,p,listRecords,c,false,art,null,model):art},stage=unknown?`<div class="sky-card-chart-ruler-stage sky-card-chart-ruler-unknown"><span class="sky-card-chart-ruler-role">Chart Ruler</span><span class="sky-card-chart-ruler-placeholder" role="img" aria-label="Chart Ruler unknown because time of day is unknown"><span class="sky-card-chart-ruler-question" aria-hidden="true">?</span></span><span class="sky-card-time-unknown-note">Requires an exact time.</span></div>`:chart?`<div class="sky-card-chart-ruler-stage"><span class="sky-card-chart-ruler-role">Chart Ruler</span>${tile(chart)}</div>`:'';return`${stage}<div class="sky-card-rulers-grid">${others.map(tile).join('')}</div>${dispositorNetwork(slot,model)}`}
function templateHousesView(asc,bySign=false){
  const descriptions=window.RelphiHouseMedallion.descriptions;
  const model=window.RelphiSkyStartupMode.readLearnGeometry();
  if(!bySign&&model.system!=='whole-sign')return `<div class="sky-foundation-ledger sky-core-house-tiles" data-core-view="houses">${model.cusps.map((c,i)=>{const h=i+1,rounded=norm(Math.round(c*100)/100),sign=Math.floor(rounded/30),ruler=SIGN_RULERS[sign],coordinate=(rounded%30).toFixed(2)+'°';return `<section class="sky-core-house-card"><button type="button" class="sky-foundation-row sky-core-house-tile" data-core-select-house="${h}" data-interactive="house" data-sky="A" data-house="${h}" aria-label="House ${h}: ${esc(descriptions[h])}; cusp ${esc(SIGNS[sign])} ${coordinate}; ruler ${esc(ruler)}">${houseMedallionMarkup(h)}<span class="sky-core-house-description">${esc(descriptions[h])}</span><span class="sky-core-cusp" style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap" title="${esc(SIGNS[sign])} ${coordinate} · ruled by ${esc(ruler)}">${glyphHost(signIdentity(sign),"sky-card-house-toggle-glyph",fingerprintColor(sign)).outerHTML}<span>${coordinate}</span><span aria-hidden="true">·</span>${glyphHost(ruler,"sky-card-house-toggle-glyph").outerHTML}</span></button></section>`}).join('')}</div>`;
  return `<div class="sky-foundation-ledger sky-core-house-tiles" data-core-view="${bySign?'signs':'houses'}">${Array.from({length:12},(_,i)=>{
    const signIndex=bySign?i:(asc+i)%12,h=window.RelphiSkyStartupMode.readLearnHouse(signIndex*30+15),name=SIGNS[signIndex],description=descriptions[h];
    const glyph=glyphHost(signIdentity(signIndex),"sky-card-house-toggle-glyph",fingerprintColor(signIndex)).outerHTML,medallion=houseMedallionMarkup(h),label=`<span class="sky-foundation-row-name">${esc(name)}</span>`;
    const content=bySign?glyph+label+medallion:medallion+`<span class="sky-core-house-description">${esc(description)}</span>`+glyph+label;
    return `<section class="sky-core-house-card" style="--ruler-sign-color:${fingerprintColor(signIndex)};--ruler-house-color:${fingerprintColor(h-1)}"><span class="sky-card-ruler-rail sky-card-ruler-rail-sign" aria-hidden="true"></span><button type="button" class="sky-foundation-row sky-core-house-tile" data-core-select-sign="${signIndex}" data-house="${h}" data-sign="${signIndex}" data-interactive="sign" aria-pressed="false" aria-label="${esc(bySign?name+', House '+h:'House '+h+': '+description+', '+name)}" >${content}</button><span class="sky-card-ruler-rail sky-card-ruler-rail-house" aria-hidden="true"></span></section>`;
  }).join('')}</div>`;
}
function housesView(p,houses){if(profile(p).timeUnknown===true)return'<div class="sky-card-time-unknown-panel"><strong>Houses unavailable</strong><span>House cusps require an exact time of day.</span></div>';return houses.length?'<div class="sky-card-houses"></div>':'<p class="sky-card-hits-empty">House cusps are needed to map decan cards by house.</p>'}
function skyDataSignature(p){const pr=profile(p);return JSON.stringify([p.instant||p.dateTime||pr.instant||pr.dateTime||'',pr.timeUnknown===true,pr.houseSystem||p.houseSystem||'',pr.houseCusps||pr.cusps||p.houseCusps||p.cusps||p.houses||null,source(p).map(([key,v])=>[key,v.name||v.label||v.body||v.planet||v.point||v.id||v.glyphId||'',longitude(v),v.house??v.houseNumber??v.house_number??null])])}
function render(slot){const target=mount(slot),p=read(slot);if(!target||!p)return;const tab=state[slot].tab,houses=tab==='houses'&&profile(p).timeUnknown!==true?houseDecans(p):[],skySignature=skyDataSignature(p);target.innerHTML=`<section class="sky-card-hits-structure" data-card-hits-structure-slot="${slot}" data-card-hits-sky-signature="${esc(skySignature)}" style="--slot-color:${slot==='A'?'#c9211e':'#2462d0'}"><div class="sky-card-hits-structure-toolbar"><div class="sky-card-hits-structure-tabs" role="tablist" aria-label="Card Hits views"><button type="button" class="sky-card-hits-structure-tab" data-card-hits-view="rulers" role="tab" aria-selected="${tab==='rulers'}">Rulers</button><button type="button" class="sky-card-hits-structure-tab" data-card-hits-view="houses" role="tab" aria-selected="${tab==='houses'}">Houses</button></div></div>${tab==='rulers'?rulersView(slot,p):housesView(p,houses)}</section>`; window.RelphiSkyCardHitsInplace.mountView(target.firstElementChild,houses);hydrateCanonicalGlyphs(target);hydrateHouseMedallions(target)}
function refreshOpen(){['A','B'].forEach(slot=>{
  if(!open(slot))return;
  const target=mount(slot),p=read(slot);if(!target||!p)return;
  const structure=target.querySelector(':scope>.sky-card-hits-structure');
  const renderedTab=structure?.querySelector('.sky-card-hits-structure-tab[aria-selected="true"]')?.dataset.cardHitsView||'';
  const wantedTab=state[slot].tab;
  const renderedSky=structure?.dataset.cardHitsSkySignature||'';
  const wantedSky=skyDataSignature(p);
  if(!structure||renderedTab!==wantedTab||renderedSky!==wantedSky)render(slot);
})}
function relationSlots(row){const mode=row.dataset.relationshipMode||document.documentElement.dataset.skyRelationshipMode||'A-B';if(mode==='A-A')return['A','A'];if(mode==='B-B')return['B','B'];return[row.dataset.leftSky||'A',row.dataset.rightSky||'B']}
function clearFocusVisual(){document.documentElement.removeAttribute('data-sky-card-ruler-focus');document.documentElement.removeAttribute('data-sky-card-ruler-slot');document.querySelectorAll('.sky-card-ruler-dim,.sky-card-ruler-kept,.sky-card-ruler-sign,.sky-card-ruler-hidden').forEach(n=>n.classList.remove('sky-card-ruler-dim','sky-card-ruler-kept','sky-card-ruler-sign','sky-card-ruler-hidden'));window.dispatchEvent(new CustomEvent('relphi:sky-card-ruler-focus-changed',{detail:{active:false}}))}
function clearFocus(){state.A.focus=null;state.B.focus=null;clearFocusVisual()}
function countRelationships(){requestAnimationFrame(()=>{const rows=Array.from(document.querySelectorAll('.sky-foundation-relationship-row')).filter(r=>!r.classList.contains('sky-foundation-single-sky-cross-hidden')),shown=rows.filter(r=>!r.hidden&&!Array.from(r.classList).some(n=>/hidden$/.test(n))).length,count=document.getElementById('skyFoundationRelationshipCount');if(count)count.textContent=`${shown}/${rows.length}`})}
function applyFocus(slot,focus){clearFocusVisual();if(!focus){countRelationships();return}const p=read(slot),base=records(p),c=profile(p).timeUnknown===true?null:cusps(p,base),listRecords=housed(base,c),chain=focus.chain?dispositorModel(listRecords).chains.find(x=>x.id===focus.chain):null,ruler=focus.ruler||chain?.name||'',ids=new Set(chain?chain.ids:ruledPlacements(ruler,listRecords).map(r=>r.canonical)),signs=new Set(chain?[]:(RULER_SIGNS[ruler]||[]).map(s=>String(SIGNS.indexOf(s)))),houses=new Set(chain?[]:ruledHouses(ruler,c).map(x=>String(x.house)));if(focus.calculation){const lord=planetRecord(listRecords,ruler);if(lord){ids.add(lord.canonical);signs.add(String(lord.signIndex));if(lord.house)houses.add(String(lord.house))}}document.documentElement.dataset.skyCardRulerFocus=ruler;document.documentElement.dataset.skyCardRulerSlot=slot;document.querySelectorAll('#skyFoundationWheelMount [data-layer="placements"] [data-sky][data-placement],#skyFoundationWheelMount [data-layer="leaders"] [data-sky][data-placement]').forEach(n=>{if(n.dataset.sky!==slot)return;const keep=ids.has(canonical(n.dataset.placement));n.classList.toggle('sky-card-ruler-kept',keep);n.classList.toggle('sky-card-ruler-dim',!keep)});document.querySelectorAll('#skyFoundationWheelMount [data-interactive="sign"]').forEach(n=>n.classList.toggle('sky-card-ruler-sign',signs.has(String(n.dataset.sign??n.dataset.signIndex??''))));const kept=new Set();document.querySelectorAll('.sky-foundation-relationship-row').forEach(row=>{const [ls,rs]=relationSlots(row),keep=(ls===slot&&ids.has(canonical(row.dataset.leftPlacement)))||(rs===slot&&ids.has(canonical(row.dataset.rightPlacement)));row.classList.toggle('sky-card-ruler-hidden',!keep);if(keep&&row.dataset.relationIndex!=null)kept.add(String(row.dataset.relationIndex))});document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] [data-relation-index]').forEach(n=>n.classList.toggle('sky-card-ruler-hidden',!kept.has(String(n.dataset.relationIndex||''))));document.querySelectorAll('#skyFoundationWheelMount [data-focus-piece="house"],#skyFoundationWheelMount [data-interactive="house"]').forEach(n=>{if(n.dataset.sky&&n.dataset.sky!==slot)return;n.classList.toggle('sky-card-ruler-sign',houses.has(String(n.dataset.house??n.dataset.houseNumber??'')))});countRelationships();window.dispatchEvent(new CustomEvent('relphi:sky-card-ruler-focus-changed',{detail:{active:true,slot,ruler,mode:chain?'dispositor':'ruler',placements:Array.from(ids),signs:Array.from(signs,Number),houses:Array.from(houses,Number)}}))}
function fingerprint(p){
  const info=chartRulerInfo(p);if(!info?.card)return null;
  const root=document.createElement('span');
  root.className='sky-card-ruler-fingerprint sky-card-ruler-rail-stack';
  root.dataset.chartRulerFingerprint=info.ruler;
  if(Number.isFinite(info.signIndex)){
    root.dataset.rulerSign=String(info.signIndex);
    root.style.setProperty('--ruler-sign-color',fingerprintColor(info.signIndex));
  }
  if(Number.isInteger(info.house)){
    root.dataset.rulerHouse=String(info.house);
    root.style.setProperty('--ruler-house-color',fingerprintColor(info.house-1));
  }
  const img=document.createElement('img');
  img.src=fingerprintCardSrc(info.card);
  img.alt='';
  img.loading='eager';
  img.decoding='async';
  img.fetchPriority='high';
  img.width=24;img.height=40;
  img.dataset.cardMedia='fingerprint-local-eager';
  if(Number.isFinite(info.signIndex)){
    const rail=document.createElement('span');
    rail.className='sky-card-ruler-rail sky-card-ruler-rail-sign sky-card-ruler-fingerprint-rail sky-card-ruler-fingerprint-rail-sign';
    rail.dataset.rulerSignRail=String(info.signIndex);
    rail.setAttribute('aria-hidden','true');
    root.appendChild(rail);
  }
  root.appendChild(img);
  if(Number.isInteger(info.house)){
    const rail=document.createElement('span');
    rail.className='sky-card-ruler-rail sky-card-ruler-rail-house sky-card-ruler-fingerprint-rail sky-card-ruler-fingerprint-rail-house';
    rail.dataset.rulerHouseRail=String(info.house);
    rail.setAttribute('aria-hidden','true');
    root.appendChild(rail);
  }
  root.setAttribute('aria-label',`${info.ruler} is chart ruler${info.sign?` and is in ${info.sign}`:''}${info.house?`, house ${info.house}`:''}.`);
  return root;
}
function patchCurrent(){['A','B'].forEach(slot=>{const shell=window.RelphiSkyCardShell?.get?.(slot),m=shell?.cardHitsFingerprint,p=read(slot),liveUnknown=shell?.editor?.querySelector?.('[data-ww-field="time-unknown"]')?.checked===true,savedUnknown=profile(p).timeUnknown===true;if(!m)return;if(liveUnknown||savedUnknown){window.RelphiSkyDrawerFingerprints?.render?.();return}const info=chartRulerInfo(p);if(!info)return;const houseKey=String(info.house??'');if(m.firstElementChild?.dataset?.chartRulerFingerprint===info.ruler&&m.dataset.rulerSign===String(info.signIndex)&&m.dataset.rulerHouse===houseKey)return;const fp=fingerprint(p);if(!fp)return;m.replaceChildren(fp);m.hidden=false;m.dataset.rulerSign=String(info.signIndex);m.dataset.rulerHouse=houseKey;m.setAttribute('aria-label',fp.getAttribute('aria-label'))})}
function patchSaved(){const pop=document.getElementById('skySavedSkiesPopover');if(!pop||pop.hidden)return;const map=new Map(library().map(r=>[recordRef(r),r]));pop.querySelectorAll('.sky-saved-list-row').forEach(row=>{const item=row.querySelector('[data-saved-sky-ref]');if(!item)return;const r=map.get(String(item.dataset.savedSkyRef||'')),part=item.querySelector('.sky-saved-fingerprint-piece[data-fingerprint-part="card"]'),info=chartRulerInfo(r);if(!r||!part||!info)return;const houseKey=String(info.house??'');if(part.firstElementChild?.dataset?.chartRulerFingerprint===info.ruler&&part.dataset.rulerSign===String(info.signIndex)&&part.dataset.rulerHouse===houseKey)return;const fp=fingerprint(r);if(!fp)return;part.replaceChildren(fp);part.dataset.rulerSign=String(info.signIndex);part.dataset.rulerHouse=houseKey;part.title=`Chart ruler: ${info.ruler}${info.sign?` in ${info.sign}`:''}${info.house?` · House ${info.house}`:''}`})}
function activeFocus(){for(const slot of['A','B'])if(state[slot].focus)return{slot,...state[slot].focus};return null}
function capturePriorFoundationFocus(){
  if(priorFoundationFocus)return;
  priorFoundationFocus=window.RelphiSkyFoundationInteractions?.captureFocus?.()||null;
}
function restorePriorFoundationFocus(){
  const snapshot=priorFoundationFocus;priorFoundationFocus=null;
  if(!snapshot)return;
  requestAnimationFrame(()=>window.RelphiSkyFoundationInteractions?.restoreFocus?.(snapshot));
}
function dismissRulerFocus(slot,{restore=true,rerender=true}={}){
  clearFocus();
  if(slot&&rerender)render(slot);
  countRelationships();
  if(restore)restorePriorFoundationFocus();
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refreshOpen();patchCurrent();patchSaved();const f=activeFocus();if(f)applyFocus(f.slot,f)})}
function toggleCalculatedLord(slot,ruler){
  if(!KEYS[slot]||![...RULERS,'North Node','South Node'].includes(ruler))return false;
  const current=activeFocus();
  if(current?.slot===slot&&current?.ruler===ruler&&current.calculation){dismissRulerFocus(slot,{restore:true});return false}
  if(!current)capturePriorFoundationFocus();
  state.A.focus=null;state.B.focus=null;state[slot].focus={ruler,calculation:true};
  applyFocus(slot,state[slot].focus);return true;
}
function clearCalculatedLord(){const focus=activeFocus();if(focus?.calculation)dismissRulerFocus(focus.slot,{restore:true})}
function click(e){
  const tab=e.target.closest?.('[data-card-hits-view]');
  if(tab){
    const root=tab.closest('[data-card-hits-structure-slot]'),slot=root?.dataset.cardHitsStructureSlot;
    if(!KEYS[slot])return;
    const focus=activeFocus();
    if(focus)dismissRulerFocus(focus.slot,{restore:true,rerender:focus.slot!==slot});
    state[slot].tab=tab.dataset.cardHitsView==='houses'?'houses':'rulers';
    render(slot);
    return;
  }

  const network=e.target.closest?.('[data-card-dispositor-network]');
  if(network){
    const slot=network.closest('[data-card-hits-structure-slot]')?.dataset.cardHitsStructureSlot;
    if(!KEYS[slot])return;
    state[slot].network=!state[slot].network;
    if(!state[slot].network&&state[slot].focus?.chain){dismissRulerFocus(slot);return}
    render(slot);return;
  }
  const chain=e.target.closest?.('[data-card-dispositor]');
  if(chain){
    const slot=chain.closest('[data-card-hits-structure-slot]')?.dataset.cardHitsStructureSlot,id=chain.dataset.cardDispositor,current=activeFocus();
    if(!KEYS[slot])return;
    if(current?.slot===slot&&current?.chain===id){dismissRulerFocus(slot);return}
    if(!current)capturePriorFoundationFocus();
    state.A.focus=null;state.B.focus=null;state[slot].focus={chain:id};state[slot].network=true;
    applyFocus(slot,state[slot].focus);if(current&&current.slot!==slot)render(current.slot);render(slot);return;
  }
  const ruler=e.target.closest?.('[data-card-ruler]');
  if(ruler){
    const root=ruler.closest('[data-card-hits-structure-slot]'),slot=root?.dataset.cardHitsStructureSlot;
    if(!KEYS[slot])return;
    const planet=String(ruler.dataset.cardRuler||''),current=activeFocus(),same=current?.slot===slot&&current?.ruler===planet;
    if(same){
      dismissRulerFocus(slot,{restore:true});
      return;
    }
    if(!current)capturePriorFoundationFocus();
    state.A.focus=null;state.B.focus=null;state[slot].focus={ruler:planet};
    applyFocus(slot,state[slot].focus);if(current&&current.slot!==slot)render(current.slot);render(slot);
    return;
  }

  const clear=e.target.closest?.('[data-card-ruler-clear]');
  if(clear){
    const root=clear.closest('[data-card-hits-structure-slot]'),slot=root?.dataset.cardHitsStructureSlot;
    dismissRulerFocus(KEYS[slot]?slot:activeFocus()?.slot,{restore:true});
    return;
  }
}
function dismissRulerFocusOnPointerDown(e){
  const focus=activeFocus();if(!focus)return;
  // Clipboard commands preserve focus; the tab click handler owns tab changes and focus dismissal.
  if(e.target.closest?.('[data-calc-lord],[data-card-ruler],[data-card-ruler-detail],.sky-card-dispositor-network,[data-card-dispositor],[data-card-ruler-clear],[data-copy-card-hits-view],[data-card-hits-view]'))return;

  // A new wheel or relationship selection is intentional and should replace
  // the prior focus rather than restoring it after this pointer action.
  const choosingNewFoundationFocus=!!e.target.closest?.('#skyFoundationWheelMount [data-interactive],.sky-foundation-relationship-row[data-relation-index]');
  dismissRulerFocus(focus.slot,{restore:!choosingNewFoundationFocus});
}
function start(){styles();window.RelphiGlyphIntegrity?.assert?.();window.addEventListener('pointerdown',dismissRulerFocusOnPointerDown,true);document.addEventListener('click',click,true);window.addEventListener('relphi:sky-drawer-opened',e=>{const{slot,drawer}=e.detail||{};if(drawer==='card-hits'&&KEYS[slot])requestAnimationFrame(()=>render(slot))});window.addEventListener('storage',e=>{if(!e.key||Object.values(KEYS).includes(e.key)||e.key===LIBRARY_KEY)schedule()});['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready','relphi:saved-sky-library-changed','relphi:saved-sky-loaded','relphi:sky-b-restored','relphi:sky-session-recovered','relphi:sky-house-multiselect-changed'].forEach(n=>window.addEventListener(n,schedule));const watch=()=>{const pop=document.getElementById('skySavedSkiesPopover');if(!pop)return false;savedObserver=new MutationObserver(rs=>{if(rs.some(r=>r.addedNodes.length||r.removedNodes.length))requestAnimationFrame(patchSaved)});savedObserver.observe(pop,{childList:true,subtree:true});return true};if(!watch()){const finder=new MutationObserver(()=>{if(watch())finder.disconnect()});finder.observe(document.body,{childList:true,subtree:true})}schedule();setTimeout(schedule,0)}
window.RelphiSkyCardHitsDrawer=Object.freeze({getHits:()=>[],thumbnailFor:thumb,displayName:cardName});
function renderTemplate(target,asc,ruler,tab,selectedSign=null){
  const cusps=window.RelphiSkyStartupMode.readLearnGeometry().cusps;
  target.innerHTML=tab==='rulers'?rulersView(null,null,{asc,cusps,ruler,selectedSign}):templateHousesView(asc,tab==='signs');
  target.querySelectorAll('[data-card-ruler]').forEach(button=>{button.dataset.coreRuler=button.dataset.cardRuler});
  const clear=target.querySelector('[data-card-ruler-clear]');if(clear){delete clear.dataset.cardRulerClear;clear.dataset.coreClearRuler='true'}
  hydrateCanonicalGlyphs(target);hydrateHouseMedallions(target);hydrateHouseGlyphs(target);
}
window.RelphiSkyCardHitsStructure=Object.freeze({render:schedule,annualProfection,calculationPoints,calculationHouse,toggleCalculatedLord,clearCalculatedLord,chartRulerInfo,fingerprint,houseDecans,signRuler,rulerSnapshot,dispositorModel,dispositorLabel,clearRulerFocus:clearFocus,renderTemplate,glyphMarkup,glyphHost,hydrateHouseGlyphs,houseMedallionMarkup,hydrateCanonicalGlyphs,hydrateHouseMedallions,templateRulerSigns:ruler=>(RULER_SIGNS[ruler]||[]).map(name=>SIGNS.indexOf(name))});
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();