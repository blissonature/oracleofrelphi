// Houses & Signs and library chart-ruler fingerprints; placement profiles own rulership disclosure.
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
const RULER_SIGNS={Sun:['Leo'],Moon:['Cancer'],Mercury:['Gemini','Virgo'],Venus:['Taurus','Libra'],Mars:['Aries','Scorpio'],Jupiter:['Sagittarius','Pisces'],Saturn:['Capricorn','Aquarius']};
const DECAN_CARDS=[['two_of_wands','three_of_wands','four_of_wands'],['five_of_pentacles','six_of_pentacles','seven_of_pentacles'],['eight_of_swords','nine_of_swords','ten_of_swords'],['two_of_cups','three_of_cups','four_of_cups'],['five_of_wands','six_of_wands','seven_of_wands'],['eight_of_pentacles','nine_of_pentacles','ten_of_pentacles'],['two_of_swords','three_of_swords','four_of_swords'],['five_of_cups','six_of_cups','seven_of_cups'],['eight_of_wands','nine_of_wands','ten_of_wands'],['two_of_pentacles','three_of_pentacles','four_of_pentacles'],['five_of_swords','six_of_swords','seven_of_swords'],['eight_of_cups','nine_of_cups','ten_of_cups']];
const PLANET_FALLBACK={Sun:'the_sun',Moon:'the_high_priestess',Mercury:'the_magician',Venus:'the_empress',Mars:'the_tower',Jupiter:'wheel_of_fortune',Saturn:'the_world'};
const ALIASES={sun:'Sun',moon:'Moon',mercury:'Mercury',venus:'Venus',mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',uranus:'Uranus',neptune:'Neptune',pluto:'Pluto',asc:'Ascendant',rising:'Ascendant',ascendant:'Ascendant',dsc:'Descendant',descendant:'Descendant',mc:'Midheaven',midheaven:'Midheaven',ic:'Imum Coeli','north-node':'North Node','north node':'North Node',node:'North Node','south-node':'South Node','south node':'South Node',chiron:'Chiron',lilith:'Lilith',vertex:'Vertex','part-of-fortune':'Part of Fortune','part of fortune':'Part of Fortune',fortune:'Part of Fortune'};
const state={A:{houseView:'houses'},B:{houseView:'houses'}};
const FINGERPRINT_COLORS=['#e53935','#f06b32','#f39a2e','#f5be3d','#f1dc43','#a9cf46','#43a85b','#2ca69b','#3285c7','#5961c8','#8c4fb4','#bd438e'];
let queued=false,savedObserver=null;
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
function chartRuler(list){const a=asc(list);return a?SIGN_RULERS[a.signIndex]||'':''}
function chartRulerInfo(p){const base=records(p),ruler=chartRuler(base);if(!ruler)return null;const c=cusps(p,base),list=housed(base,c),pr=planetRecord(list,ruler),si=pr?.signIndex,house=Number(pr?.house);return{ruler,card:planetCard(ruler),signIndex:Number.isFinite(si)?si:null,sign:Number.isFinite(si)?SIGNS[si]:'',house:Number.isInteger(house)&&house>=1&&house<=12?house:null,list}}
function numericCusps(raw){if(!raw)return null;let a=null;if(Array.isArray(raw))a=raw.map(v=>Number(typeof v==='object'?(v.longitude??v.value??v.degree):v));else if(typeof raw==='object'){const keyed=[];for(let h=1;h<=12;h++){const v=raw[h]??raw[String(h)]??raw[`h${h}`]??raw[`house${h}`];keyed.push(Number(typeof v==='object'?(v?.longitude??v?.value??v?.degree):v))}a=keyed.every(Number.isFinite)?keyed:Object.values(raw).map(v=>Number(typeof v==='object'?(v?.longitude??v?.value??v?.degree):v)).filter(Number.isFinite)}return a&&a.length>=12&&a.slice(0,12).every(Number.isFinite)?a.slice(0,12).map(norm):null}
function cusps(p,list=records(p)){const pr=profile(p);for(const raw of[pr.houseCusps,pr.cusps,p?.houseCusps,p?.cusps,p?.houses]){const c=numericCusps(raw);if(c)return c}const a=asc(list);if(!a)return null;const system=String(pr.houseSystem||p?.houseSystem||'whole-sign').toLowerCase(),start=system.includes('whole')?Math.floor(a.value/30)*30:a.value;return Array.from({length:12},(_,i)=>norm(start+i*30))}
function houseFor(lon,c){if(!c)return null;for(let i=0;i<12;i++){const start=norm(c[i]),end=norm(c[(i+1)%12]),span=norm(end-start)||360,offset=norm(lon-start);if(offset<span||Math.abs(offset-span)<1e-8)return i+1}return null}
function housed(list,c){return list.map(r=>r.house?r:{...r,house:houseFor(r.value,c)})}
function intersects(dStart,hStart,hEnd){const end=hEnd>hStart?hEnd:hEnd+360;for(const shift of[0,360]){const s=dStart+shift;if(Math.max(s,hStart)<Math.min(s+10,end)-1e-7)return true}return false}
function houseDecans(p){const base=records(p),c=cusps(p,base);if(!c)return[];const list=housed(base,c),counts=new Map();list.forEach(r=>{if(!r.house)return;const k=`${r.house}|${r.signIndex}:${r.decan}`;counts.set(k,(counts.get(k)||0)+1)});return Array.from({length:12},(_,i)=>{const house=i+1,start=norm(c[i]),next=norm(c[(i+1)%12]),end=next>start?next:next+360,out=[];for(let d=0;d<36;d++){const ds=d*10;if(!intersects(ds,start,end))continue;const si=Math.floor(d/3),decan=d%3,key=`${si}:${decan}`;out.push({signIndex:si,decan,key,card:decanCard(si,decan),count:counts.get(`${house}|${key}`)||0})}return{house,cusp:start,signIndex:Math.floor(start/30),sign:SIGNS[Math.floor(start/30)],cards:out}})}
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
  scope.querySelectorAll('[data-relphi-house-glyph]').forEach(host=>{
    if(host.dataset.relphiHouseGlyphHydrated==='true')return;
    const id=host.dataset.relphiHouseGlyph,entry=registry.get?.(id)||registry.resolve?.(id);if(!entry)return;
    host.dataset.relphiHouseGlyphHydrated='true';host.replaceChildren();
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','-32 -32 64 64');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');host.appendChild(svg);
    try{
      const bubble=component.createBubble(svg,entry.id,{radius:relationshipMatchedRadius(host),padding:1,color:host.dataset.relphiHouseGlyphColor||'#111111',fill:'#ffffff'});
      if(bubble.circle){bubble.circle.style.opacity='0';bubble.circle.setAttribute('aria-hidden','true')}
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
.sky-card-hits-structure{--accent:var(--slot-color,#655d56);display:grid;gap:1rem;padding:14px 12px 20px;min-width:0}.sky-card-hits-structure-tabs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;width:min(360px,100%);min-width:0;box-sizing:border-box;padding:3px;border:1px solid rgba(31,27,24,.12);border-radius:999px;background:#f5f0e9}.sky-card-hits-structure-tab{appearance:none;min-height:34px;border:0;border-radius:999px;background:transparent;color:#5d554e;cursor:pointer;font:850 .68rem/1 system-ui,sans-serif}.sky-card-hits-structure-tab:is([aria-selected="true"],[aria-pressed="true"]){background:#fff;color:#211d19;box-shadow:0 1px 3px rgba(31,27,24,.12)}
.sky-card-chart-ruler-placeholder{position:relative;display:grid;place-items:center;width:72px;aspect-ratio:3/5;border:1px solid rgba(31,27,24,.14);background:rgba(255,255,255,.42);box-shadow:0 1px 4px rgba(31,27,24,.05)}.sky-card-chart-ruler-question{font:300 3rem/1 Georgia,serif;color:rgba(31,27,24,.28)}.sky-card-time-unknown-note{color:#81776e;font:750 .58rem/1.25 system-ui,sans-serif}.sky-card-time-unknown-panel{display:grid;gap:.35rem;padding:1rem;border:1px solid rgba(31,27,24,.12);border-radius:10px;background:#fffdf8;color:#5f574f;font:700 .68rem/1.35 system-ui,sans-serif}.sky-card-time-unknown-panel strong{color:#29231e;font-size:.76rem}
.sky-card-sign-list{display:grid;gap:4px;min-width:0}.sky-card-sign-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:4px;align-items:center;padding:5px;border-bottom:1px solid rgba(31,27,24,.1);font:700 .68rem/1.2 system-ui,sans-serif}.sky-card-sign-row>span{display:flex;gap:3px;align-items:center;min-width:0;overflow-wrap:anywhere}.sky-card-sign-houses{flex-wrap:wrap;justify-content:flex-end}
/* Shared domicile art and chart-ruler fingerprint primitives. */
.sky-core-chart-ruler-tag{color:#655d56;font:750 .55rem/1.2 system-ui,sans-serif}

.sky-card-ruler-rail-stack{position:relative;display:grid;grid-template-columns:1fr;gap:0;place-items:center;width:var(--ruler-stack-box-width,var(--ruler-art-width,64px));height:auto;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible}.sky-card-ruler-rail-stack>img{display:block;width:var(--ruler-art-width,64px);height:auto;object-fit:contain;border:0;border-radius:0;box-shadow:none;clip-path:none}.sky-card-ruler-rail{display:block;width:var(--ruler-art-width,64px);height:var(--ruler-rail-height,4px);border:0;border-radius:0;outline:0;box-shadow:none;pointer-events:none}.sky-card-ruler-rail-sign{background:var(--ruler-sign-color,#777)}.sky-card-ruler-rail-house{background:var(--ruler-house-color,#777)}.sky-card-inline-glyph{display:inline-grid;place-items:center;flex:0 0 var(--card-inline-glyph-size,18px);width:var(--card-inline-glyph-size,18px);height:var(--card-inline-glyph-size,18px);color:#111;overflow:visible}
.sky-card-houses{display:grid;gap:.8rem;min-width:0}.sky-card-house-row{display:grid;grid-template-columns:minmax(0,1fr);gap:.65rem;align-items:start;min-width:0;padding:.8rem .75rem;border:1px solid rgba(31,27,24,.11);border-radius:.95rem;background:#fffdfa}.sky-card-house-label{display:flex;align-items:center;justify-content:space-between;gap:.55rem;min-width:0}.sky-card-house-label>.relphi-house-medallion{flex:0 0 18px}.sky-card-house-label span{color:#665c54;font:720 .6rem/1.25 system-ui,sans-serif}.sky-card-house-label>span:last-child{display:flex;align-items:center;justify-content:flex-end;gap:.3rem;min-width:0}.sky-card-house-decans{display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:.6rem;align-items:start;justify-content:stretch;width:100%;min-width:0;overflow:visible;padding:.05rem 0}.sky-card-house-decan{display:grid;justify-items:center;gap:.34rem;min-width:0}.sky-card-house-decan-art{position:relative;display:grid;place-items:center;width:62px;height:auto;max-width:100%;border:0!important;outline:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;overflow:visible!important}.sky-card-house-art-native{display:block!important;width:100%!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important;object-fit:contain!important;object-position:center!important;border:0!important;outline:0!important;border-radius:0!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important}.sky-card-house-decan-count{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border:0;border-radius:999px;background:var(--accent);color:#fff;box-shadow:none;font:900 8px/1 system-ui,sans-serif}.sky-card-house-decan-count.is-zero{background:#8e867f;opacity:.78}.sky-card-house-decan-label{display:flex;align-items:center;justify-content:center;gap:.18rem;min-height:24px;max-width:100%;padding:.15rem .1rem;color:#5f554d;font:760 .52rem/1.05 system-ui,sans-serif;text-align:center;white-space:nowrap}.sky-card-house-decan-label .sky-card-inline-glyph{flex-basis:18px;width:18px;height:18px;color:#111}
.sky-card-ruler-fingerprint{--ruler-art-width:24px;--ruler-stack-box-width:34px;--ruler-rail-height:3px}.sky-card-inline-glyph svg{display:block;width:var(--card-inline-glyph-size,18px)!important;height:var(--card-inline-glyph-size,18px)!important;min-width:var(--card-inline-glyph-size,18px)!important;min-height:var(--card-inline-glyph-size,18px)!important;max-width:var(--card-inline-glyph-size,18px)!important;max-height:var(--card-inline-glyph-size,18px)!important;overflow:visible!important;transform:none!important}
@media(max-width:720px){.sky-card-house-row{gap:.6rem;padding:.75rem .68rem}.sky-card-house-decans{grid-template-columns:repeat(auto-fit,minmax(58px,1fr));gap:.55rem}}
`;document.head.appendChild(s)}
function mount(slot){return window.RelphiSkyCardShell?.get?.(slot)?.cardHits||null}
function open(slot){return!!window.RelphiSkyCardShell?.get?.(slot)?.root?.querySelector(':scope > .sky-card-drawer[data-sky-drawer="card-hits"][open]')}
function houseLabel(h){return `<div class="sky-card-house-label">${houseMedallionMarkup(h.house)}<span>${glyphMarkup(h.signIndex)}${esc(h.sign)} cusp</span></div>`}
function templateHousesView(asc,bySign=false){
  const descriptions=window.RelphiHouseMedallion.descriptions;
  return `<div class="sky-foundation-ledger sky-core-house-tiles" data-core-view="${bySign?'signs':'houses'}">${Array.from({length:12},(_,i)=>{
    const signIndex=bySign?i:(asc+i)%12,h=(signIndex-asc+12)%12+1,name=SIGNS[signIndex],description=descriptions[h];
    const glyph=glyphHost(signIdentity(signIndex),"sky-card-house-toggle-glyph",fingerprintColor(signIndex)).outerHTML,medallion=houseMedallionMarkup(h),label=`<span class="sky-foundation-row-name">${esc(name)}</span>`;
    const content=bySign?glyph+label+medallion:medallion+`<span class="sky-core-house-description">${esc(description)}</span>`+glyph+label;
    return `<section class="sky-core-house-card" style="--ruler-sign-color:${fingerprintColor(signIndex)};--ruler-house-color:${fingerprintColor(h-1)}"><span class="sky-card-ruler-rail sky-card-ruler-rail-sign" aria-hidden="true"></span><button type="button" class="sky-foundation-row sky-core-house-tile" data-core-select-sign="${signIndex}" data-house="${h}" data-sign="${signIndex}" data-interactive="sign" aria-pressed="false" aria-label="${esc(bySign?name+', House '+h:'House '+h+': '+description+', '+name)}" >${content}</button><span class="sky-card-ruler-rail sky-card-ruler-rail-house" aria-hidden="true"></span></section>`;
  }).join('')}</div>`;
}
function housesView(p){if(profile(p).timeUnknown===true)return'<div class="sky-card-time-unknown-panel"><strong>Houses unavailable</strong><span>House cusps require an exact time of day.</span></div>';const houses=houseDecans(p);if(!houses.length)return'<p class="sky-card-hits-empty">House cusps are needed to map decan cards by house.</p>';return`<div class="sky-card-houses">${houses.map(h=>`<section class="sky-card-house-row" data-house-number="${h.house}">${houseLabel(h)}<div class="sky-card-house-decans">${h.cards.map(x=>{const name=cardName(x.card);return`<div class="sky-card-house-decan" title="${esc(name)} · ${esc(SIGNS[x.signIndex])} ${x.decan*10}°–${x.decan*10+10}° · ${x.count} placement${x.count===1?'':'s'}"><span class="sky-card-house-decan-art">${x.card?`<img class="sky-card-house-art-native" src="${esc(fingerprintCardSrc(x.card))}" alt="" loading="lazy" decoding="async" data-card-media="local-house-art">`:''}</span><span class="sky-card-house-decan-label">${glyphMarkup(x.signIndex,'sky-card-inline-glyph')}<span>${x.decan*10}–${x.decan*10+10}°</span><span class="sky-card-house-decan-count${x.count===0?' is-zero':''}">${x.count}</span></span></div>`}).join('')}</div></section>`).join('')}</div>`}
function signsView(p){
  const known=profile(p).timeUnknown!==true,geometry=known?houseDecans(p):[];
  return '<div class="sky-card-sign-list">'+SIGNS.map((name,index)=>{
    const houses=geometry.filter(h=>h.cards.some(c=>c.signIndex===index));
    const ruler=SIGN_RULERS[index];
    return '<section class="sky-card-sign-row"><span>'+glyphMarkup(index)+' <strong>'+esc(name)+'</strong></span><span><span class="sky-card-inline-glyph" data-relphi-card-sign="'+canonical(ruler)+'"></span> '+esc(ruler)+'</span><span class="sky-card-sign-houses">'+(known?houses.map(h=>houseMedallionMarkup(h.house)).join(''):'—')+'</span></section>';
  }).join('')+'</div>';
}
function housePerspective(slot,p){
  const sign=state[slot].houseView==='signs';
  return '<div class="sky-card-hits-structure-tabs" role="group" aria-label="Houses and Signs perspectives"><button type="button" class="sky-card-hits-structure-tab" data-card-house-perspective="houses" aria-pressed="'+!sign+'">Houses</button><button type="button" class="sky-card-hits-structure-tab" data-card-house-perspective="signs" aria-pressed="'+sign+'">Signs</button></div>'+(sign?signsView(p):housesView(p));
}
function skySignature(p){return JSON.stringify([p.instant||p.dateTime||'',profile(p).timeUnknown===true,records(p).map(r=>[r.canonical,r.value]),cusps(p)])}
function render(slot){const target=mount(slot),p=read(slot);if(!target||!p)return;target.innerHTML=`<section class="sky-card-hits-structure" data-card-hits-structure-slot="${slot}" data-card-hits-view-current="houses" data-card-hits-sky-signature="${esc(skySignature(p))}" style="--slot-color:${slot==='A'?'#c9211e':'#2462d0'}">${housePerspective(slot,p)}</section>`;hydrateCanonicalGlyphs(target);hydrateHouseMedallions(target);window.RelphiSkyCardShell?.syncNavigation?.(slot)}
function activateView(slot){if(KEYS[slot])render(slot)}
function refreshOpen(){['A','B'].forEach(slot=>{if(!open(slot))return;const target=mount(slot),p=read(slot);if(!target||!p)return;const structure=target.querySelector(':scope>.sky-card-hits-structure');if(!structure||structure.dataset.cardHitsSkySignature!==skySignature(p))render(slot)})}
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
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refreshOpen();patchCurrent();patchSaved()})}
function click(e){const perspective=e.target.closest?.('[data-card-house-perspective]');if(perspective){const slot=perspective.closest('[data-card-hits-structure-slot]')?.dataset.cardHitsStructureSlot;if(KEYS[slot]){state[slot].houseView=perspective.dataset.cardHousePerspective==='signs'?'signs':'houses';render(slot)}}}
function start(){styles();window.RelphiGlyphIntegrity?.assert?.();document.addEventListener('click',click,true);window.addEventListener('relphi:sky-drawer-opened',e=>{const{slot,drawer}=e.detail||{};if(drawer==='card-hits'&&KEYS[slot])requestAnimationFrame(()=>render(slot))});window.addEventListener('storage',e=>{if(!e.key||Object.values(KEYS).includes(e.key)||e.key===LIBRARY_KEY)schedule()});['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready','relphi:saved-sky-library-changed','relphi:saved-sky-loaded','relphi:sky-b-restored','relphi:sky-session-recovered','relphi:sky-house-multiselect-changed'].forEach(n=>window.addEventListener(n,schedule));const watch=()=>{const pop=document.getElementById('skySavedSkiesPopover');if(!pop)return false;savedObserver=new MutationObserver(rs=>{if(rs.some(r=>r.addedNodes.length||r.removedNodes.length))requestAnimationFrame(patchSaved)});savedObserver.observe(pop,{childList:true,subtree:true});return true};if(!watch()){const finder=new MutationObserver(()=>{if(watch())finder.disconnect()});finder.observe(document.body,{childList:true,subtree:true})}schedule();setTimeout(schedule,0)}
window.RelphiSkyCardHitsDrawer=Object.freeze({getHits:()=>[],thumbnailFor:thumb,displayName:cardName});
function renderTemplate(target,asc,tab){
  target.innerHTML=templateHousesView(asc,tab==='signs');
  hydrateCanonicalGlyphs(target);hydrateHouseMedallions(target);hydrateHouseGlyphs(target);
}
function templateMajorCard(kind,key){
  const card=kind==='planet'?planetCard(key):cards().find(c=>c.arcana==='Major'&&values(c.astrology?.sign).includes(SIGNS[key]));
  if(!card)return null;
  return {title:cardName(card),src:new URL('assets/tarot/rws-export/'+encodeURIComponent(card.card_id)+'.webp',document.baseURI).href};
}
window.RelphiSkyCardHitsStructure=Object.freeze({render:schedule,activateView,getView:slot=>KEYS[slot]?'houses':null,chartRulerInfo,fingerprint,houseDecans,renderTemplate,templateMajorCard,glyphMarkup,glyphHost,hydrateHouseGlyphs,houseMedallionMarkup,hydrateCanonicalGlyphs,hydrateHouseMedallions,templateRulerSigns:ruler=>(RULER_SIGNS[ruler]||[]).map(name=>SIGNS.indexOf(name)),rulerForSign:index=>SIGN_RULERS[index]?.toLowerCase()||null,rulerForDecan:(index,decan)=>{const card=decanCard(index,decan);return String(card?.astrology?.decan_ruler||'').toLowerCase()||null}});
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();