// Relphi-level Sky Connector: shared sky context for Drawing Board.
(function(){'use strict';if(window.__relphiSkyConnectorV1)return;window.__relphiSkyConnectorV1=true;
const KEY='relphiDrawingBoardSkyConnectorV1',LIB='relphiSkyLibraryV1',SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'],GLYPHS=['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
const BASE={enabled:false,source:'reference',savedSkyId:'',skyIds:[],moment:null,ascendantSign:'Aries',houseSystem:'whole-sign'};
function migrate(s){if(s&&s.risingSign&&!s.ascendantSign)s.ascendantSign=s.risingSign;return s}
const read=(k,f)=>{try{const x=localStorage.getItem(k);return x?JSON.parse(x):f}catch(_){return f}},save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch(_){}},state=()=>({...BASE,...(migrate(read(KEY,BASE))||{})}),library=()=>{const x=read(LIB,[]);return Array.isArray(x)?x:[]},ref=r=>String(r?.id||r?.savedSkyId||r?.metadata?.savedSkyId|| (r?.name?'legacy:'+String(r.name).trim().toLowerCase():''));
function placements(r){return r?.placements||r?.positions||r?.points||r?.bodies||{}}
function ascendantFrom(r){const p=placements(r),x=p.Ascendant||p.ascendant||p.ASC||p.Asc||p.AscendantSign||p.ascendantSign||p.Rising||p.rising;if(!x)return'';if(SIGNS.includes(x.sign))return x.sign;if(SIGNS.includes(x.zodiac))return x.zodiac;const n=Number(x.longitude);return Number.isFinite(n)?SIGNS[Math.floor((((n%360)+360)%360)/30)]:''}
function connectedEntries(s=state()){
 if(!s.enabled||s.source!=='saved')return[];
 const ids=[...new Set([s.savedSkyId,...(s.skyIds||[])].filter(Boolean))],records=library();
 return ids.map(id=>({id,sky:id==='__moment__'?s.moment?.sky:records.find(r=>ref(r)===id)})).filter(entry=>entry.sky);
}
function connected(s=state()){
 return connectedEntries(s).map(entry=>window.RelphiSkyCalculation?.completeReadingSky?.(entry.sky)||entry.sky);
}
function skyChartHref(hit){
 const revision=new URLSearchParams(location.search).get('ref'),preview=/^[0-9a-f]{40}$/i.test(revision||'');
 const url=new URL(preview?'/sky-chart-preview/sky-chart.html':'/sky-chart.html',location.origin);
 if(preview)url.searchParams.set('ref',revision);
 url.searchParams.set('connectorSky',String(hit.i??hit.skyIndex));
 const placement=hit.p||hit.planet;
 if(placement)url.searchParams.set('focusPlacement',String(placement));
 return url.href;
}
const selected=s=>connected(s)[0]||null;
function selectIds(ids,moment){
 const s=state();s.skyIds=[...new Set(ids.filter(Boolean))];s.savedSkyId=s.skyIds[0]||'';s.enabled=!!s.savedSkyId;s.source=s.enabled?'saved':'reference';if(moment!==undefined)s.moment=moment;if(!s.skyIds.includes('__moment__'))s.moment=null;
 const a=ascendantFrom(selected(s));if(a)s.ascendantSign=a;save(s);syncLive();changed();
}
function nameOf(sky){return String(sky?.name||sky?.metadata?.savedSkyName||'Saved sky')}

function ascendant(s=state()){if(!s.enabled)return'Aries';if(s.source==='saved'){const x=ascendantFrom(selected(s));if(x)return x}return SIGNS.includes(s.ascendantSign)?s.ascendantSign:'Aries'}
function houseSystem(s=state()){return window.RelphiHouseSystems?.normalizeSystem(s.houseSystem)||'whole-sign'}
function resolvedHouses(s=state()){
  const system=houseSystem(s),sky=s.enabled&&s.source==='saved'?selected(s):null;
  if(sky){
    try{const resolved=window.RelphiSkyCalculation?.resolveReadingSkyHouses?.(sky,system);if(!resolved)throw new Error('House calculator is not ready.');return {resolved,cusps:resolved.placements._houseCusps.map(p=>p.longitude),houseError:''};}
    catch(error){return {resolved:null,cusps:[],houseError:error.message};}
  }
  if(system==='whole-sign')return {resolved:null,cusps:Array.from({length:12},(_,i)=>((SIGNS.indexOf(ascendant(s))+i)%12)*30),houseError:''};
  return {resolved:null,cusps:[],houseError:'Connect a saved sky with the required angles and birth data for this house system.'};
}
function houseReference(number,s=state(),geometry=resolvedHouses(s)){
  const n=Math.max(1,Math.min(12,Number(number)||1)),rise=ascendant(s),cusp=geometry.cusps[n-1],sign=Number.isFinite(cusp)?SIGNS[Math.floor(cusp/30)]:null,data=window.RELPHI_RISING_SIGN_HOUSE_OFFSET_EFFECTS;
  const virtualRise=sign?SIGNS[(SIGNS.indexOf(sign)-n+1+12)%12]:null;
  const entry=data?.entries?.find(e=>e.ascendantSign===virtualRise&&Number(e.houseNumber)===n);
  return{kind:'house',houseNumber:n,houseName:entry?.houseName||('House '+n),sign,glyph:sign?GLYPHS[SIGNS.indexOf(sign)]:'',cusp:Number.isFinite(cusp)?cusp:null,houseSystem:houseSystem(s),ascendantSign:rise,personalized:!!s.enabled,source:s.enabled?s.source:'0-aries-reference',referent:entry?.ingredients?.houseField||data?.houseIngredients?.['house'+n]||'',signReferent:entry?.derivation?.signLayer||'',fullReferent:houseSystem(s)==='whole-sign'?(entry?.description||''):[entry?.ingredients?.houseField,entry?.derivation?.signLayer].filter(Boolean).join(' · ')};
}
function context(){const s=state(),sky=s.enabled&&s.source==='saved'?selected(s):null,geometry=resolvedHouses(s);return{enabled:!!s.enabled,source:s.enabled?s.source:'0-aries-reference',savedSky:sky,connectedSkies:connected(s),savedSkyId:s.savedSkyId||'',placements:geometry.resolved?.placements||{},ascendantSign:ascendant(s),houseSystem:houseSystem(s),cusps:geometry.cusps,houseError:geometry.houseError,houses:Array.from({length:12},(_,i)=>houseReference(i+1,s,geometry))}}
function systemOptions(s){const current=houseSystem(s);return Object.entries(window.RelphiHouseSystems?.systems||{'whole-sign':'Whole Sign'}).map(([id,label])=>'<option value="'+id+'" '+(current===id?'selected':'')+'>'+label+'</option>').join('')}
function setHouseSystem(value){const s=state();s.houseSystem=window.RelphiHouseSystems?.normalizeSystem(value)||'whole-sign';save(s);const field=document.querySelector('[data-sky-house-system]');if(field)field.value=s.houseSystem;changed();return s.houseSystem}
const signOptions=x=>'<option value="">Ascendant</option>'+SIGNS.map(s=>'<option value="'+s+'" '+(s===x?'selected':'')+'>'+s+'</option>').join('');
function changed(){window.dispatchEvent(new CustomEvent('relphi:sky-context-change',{detail:context()}))}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let watch=null,timer=null,position=null,liveError='';
function currentIds(s=state()){return s.enabled&&s.source==='saved'?[...new Set([s.savedSkyId,...(s.skyIds||[])].filter(Boolean))]:[]}
function calculateMoment(pos,mode){
 const bridge=window.RelphiSkyCalculation;if(!bridge?.calculateReadingSky)throw Error('Sky calculation is not ready.');
 const sky=bridge.calculateReadingSky({date:new Date(),latitude:pos.coords.latitude,longitude:pos.coords.longitude,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,houseSystem:state().houseSystem,name:mode==='live'?'Here & Now · Stay Current':'Here & Now · Captured'});
 return {mode,sky,updatedAt:new Date().toISOString()};
}
function refreshLive(){const s=state();if(!position||s.moment?.mode!=='live'||!currentIds(s).includes('__moment__'))return;try{s.moment=calculateMoment(position,'live');save(s);liveError='';changed()}catch(e){liveError=e.message}}
function syncLive(){
 const should=state().moment?.mode==='live'&&currentIds().includes('__moment__')&&!!window.RelphiSkyCalculation?.calculateReadingSky;
 if(should&&watch===null&&navigator.geolocation&&document.visibilityState!=='hidden'){watch=navigator.geolocation.watchPosition(p=>{position=p;refreshLive()},e=>{liveError=e.message;changed()},{maximumAge:30000,timeout:15000});timer=setInterval(refreshLive,60000)}
 if((!should||document.visibilityState==='hidden')&&watch!==null){navigator.geolocation.clearWatch(watch);clearInterval(timer);watch=null;timer=null;position=null}
}
const readOnlySkyChart=/(^|\/)sky-chart\.html$/.test(location.pathname);
if(!readOnlySkyChart)document.addEventListener('visibilitychange',syncLive);
function mount(host){
 if(!host||host.querySelector(':scope > .relphi-sky-connector'))return;
 const node=document.createElement('section');node.className='relphi-sky-connector';node.setAttribute('aria-label','Sky Connector');host.append(node);
 function render(){
  const s=state(),ids=currentIds(s),old=node.querySelector('[data-sky-find]')?.value||'',compact=host.id==='bookContext'||host.dataset.skyConnectorLayout==='compact',wasOpen=!!node.querySelector('.connector-picker')?.open;
  const settings=(s.enabled&&s.source==='rising'?'<select class="relphi-select" data-sky-ascendant aria-label="Ascendant">'+signOptions(s.ascendantSign)+'</select>':'')+(s.enabled?'<select class="relphi-select" data-sky-house-system aria-label="House system">'+systemOptions(s)+'</select>':'')+'<p data-sky-status role="status">'+esc(liveError||(s.moment?'Last calculated '+new Date(s.moment.updatedAt).toLocaleString():''))+'</p>';
  const wasSettingsOpen=!!node.querySelector('.connector-settings')?.open;
  const names=ids.map(id=>nameOf(id==='__moment__'?s.moment?.sky:library().find(r=>ref(r)===id)));
  const chips='<div class="connector-summary">'+(ids.length?ids.map((id,i)=>'<button class="relphi-button relphi-button--quiet" type="button" data-remove-sky="'+esc(id)+'" aria-label="Disconnect '+esc(names[i])+'">'+esc(names[i])+' ×</button>').join(' '):'<span>Not connected</span>')+'</div>';
  const picker='<label class="relphi-field">Find a saved sky <input class="relphi-input" type="search" data-sky-find value="'+esc(old)+'" placeholder="Sky name"></label><div data-sky-options></div><button class="relphi-button relphi-button--quiet" type="button" data-sky-library>Sky Library</button><fieldset class="relphi-fieldset"><legend>Here &amp; Now</legend><button class="relphi-button relphi-button--quiet" type="button" data-moment="capture">Capture this Moment</button> <button class="relphi-button relphi-button--quiet" type="button" data-moment="live">Stay Current</button></fieldset><button class="relphi-button relphi-button--quiet" type="button" data-sky-rising>Choose Ascendant</button>';
  if(compact){
    const label=names.length===1?names[0]:names.length>1?names.length+' skies':'Sky Connector';
    node.innerHTML='<details name="book-sky-controls" class="connector-picker"'+(wasOpen?' open':'')+'><summary class="relphi-button relphi-button--quiet" aria-label="Sky Connector: '+esc(label)+'"><span>'+esc(label)+'</span></summary><div class="connector-popover relphi-panel">'+chips+picker+'<p data-sky-status role="status">'+esc(liveError||(s.moment?'Last calculated '+new Date(s.moment.updatedAt).toLocaleString():''))+'</p></div></details><details name="book-sky-controls" class="connector-settings"'+(wasSettingsOpen?' open':'')+'><summary class="relphi-icon-button relphi-button--quiet" aria-label="Sky Connector settings" title="Sky Connector settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M10 2h4l.6 3 2.3 1.3 2.9-1 2 3.4-2.3 2v2.6l2.3 2-2 3.4-2.9-1-2.3 1.3-.6 3h-4l-.6-3-2.3-1.3-2.9 1-2-3.4 2.3-2v-2.6l-2.3-2 2-3.4 2.9 1L9.4 5Z"/></svg></summary><div class="connector-popover relphi-panel connector-settings-fields">'+settings.replace(/<p data-sky-status[\s\S]*?<\/p>/,'')+(s.enabled?'':'<small>Connect a sky to choose its settings.</small>')+'</div></details>';
  }else{
    node.innerHTML=chips.replace('<div class="connector-summary">','<div class="connector-summary"><strong>Sky Connector</strong> ')+'<details class="connector-picker"'+(wasOpen?' open':'')+'><summary>Choose or find a sky</summary>'+picker+'</details>'+settings;
  }
  const field=node.querySelector('[data-sky-house-system]');if(field)field.disabled=!!window.RelphiDrawingBoardOptionsBridge?.readingMethod?.();
  list(false);
 }
 function list(all){const q=(node.querySelector('[data-sky-find]')?.value||'').trim().toLowerCase(),ids=currentIds(),records=library().filter(r=>ref(r)&&!ids.includes(ref(r))&&(!q||nameOf(r).toLowerCase().includes(q)));
 const sorted=records.sort((a,b)=>Number(!!(b.pinned||b.metadata?.pinned))-Number(!!(a.pinned||a.metadata?.pinned)));const visible=all?sorted:q?sorted.slice(0,8):sorted.filter(r=>r.pinned||r.metadata?.pinned).slice(0,8);
 node.querySelector('[data-sky-options]').innerHTML=visible.map(r=>'<button class="relphi-button relphi-button--quiet" type="button" data-add-sky="'+esc(ref(r))+'">'+esc(nameOf(r))+'</button>').join('')||'<small>'+ (q?'No matching saved skies.':'Type a name or open Sky Library.')+'</small>'}
 node.addEventListener('input',e=>{if(e.target.matches('[data-sky-find]'))list(false)});
 node.addEventListener('change',e=>{const s=state();if(e.target.matches('[data-sky-house-system]'))setHouseSystem(e.target.value);if(e.target.matches('[data-sky-ascendant]')){s.ascendantSign=e.target.value||'Aries';save(s);changed()}});
 node.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-sky-library')){list(true);return}
 if(b.hasAttribute('data-add-sky')){selectIds([...currentIds(),b.dataset.addSky]);render();return}
 if(b.hasAttribute('data-remove-sky')){selectIds(currentIds().filter(id=>id!==b.dataset.removeSky));render();return}
 if(b.hasAttribute('data-sky-rising')){const s=state();s.enabled=true;s.source='rising';s.savedSkyId='';s.skyIds=[];s.moment=null;save(s);syncLive();render();changed();return}
 if(b.dataset.moment){const status=node.querySelector('[data-sky-status]');if(!navigator.geolocation){status.textContent='Location unavailable.';return}status.textContent='Requesting location…';navigator.geolocation.getCurrentPosition(p=>{try{const moment=calculateMoment(p,b.dataset.moment);selectIds([...currentIds(),'__moment__'],moment);render()}catch(error){status.textContent=error.message}},error=>{status.textContent=error.message},{timeout:15000,maximumAge:0});}
 });
 render();
}
// Native details remains the disclosure state owner. Outside clicks only close
// currently open connector controls; clicks inside their content are untouched.
if(!readOnlySkyChart){
document.addEventListener('click',event=>{
  document.querySelectorAll('.relphi-sky-connector details[open]').forEach(disclosure=>{
    if(!disclosure.contains(event.target))disclosure.open=false;
  });
},true);
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const disclosure=event.target.closest?.('.relphi-sky-connector details[open]');
  if(disclosure){disclosure.open=false;disclosure.querySelector('summary')?.focus();}
});
}
function install(){if(readOnlySkyChart)return;const root=document.getElementById('shortListPanel'),host=root?.querySelector('.relphi-board-sky-row')||root?.querySelector('.drawing-board-top-actions');if(host)mount(host);const book=document.getElementById('bookContext');if(book)mount(book);syncLive()}
function identity(s){return JSON.stringify([s.enabled,s.source,s.savedSkyId,s.skyIds,s.ascendantSign,s.houseSystem,s.moment?.mode])}
if(!readOnlySkyChart){
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===LIB){let structural=e.key===LIB;try{structural=structural||identity(JSON.parse(e.oldValue||'{}'))!==identity(JSON.parse(e.newValue||'{}'))}catch(_){structural=true}if(structural){document.querySelectorAll('.relphi-sky-connector').forEach(n=>n.remove());install()}changed()}});

window.addEventListener('relphi:sky-context-change',()=>{document.querySelectorAll('[data-sky-status]').forEach(n=>{if(state().moment)n.textContent=liveError||'Last calculated '+new Date(state().moment.updatedAt).toLocaleString()})});
let queued=false;new MutationObserver(mutations=>{const needsInstall=mutations.some(m=>Array.from(m.addedNodes||[]).some(node=>node.nodeType===1&&(node.classList?.contains('drawing-board-top-actions')||node.querySelector?.('.drawing-board-top-actions'))));if(!needsInstall||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;install()})}).observe(document.documentElement,{childList:true,subtree:true});window.addEventListener('relphi:tarot-enhancements-ready',()=>{install();changed()});}
const SIGN_RULERS=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const EXALTATIONS=['Sun','Moon',null,'Jupiter',null,'Mercury','Saturn',null,null,'Mars',null,'Venus'];
const DECAN_RULERS=[['Mars','Sun','Venus'],['Mercury','Moon','Saturn'],['Jupiter','Mars','Sun'],['Venus','Mercury','Moon'],['Saturn','Jupiter','Mars'],['Sun','Venus','Mercury'],['Moon','Saturn','Jupiter'],['Mars','Sun','Venus'],['Mercury','Moon','Saturn'],['Jupiter','Mars','Sun'],['Venus','Mercury','Moon'],['Saturn','Jupiter','Mars']];
const PLANET_ALIASES={asc:'Ascendant',rising:'Ascendant',dsc:'Descendant',mc:'Midheaven','medium coeli':'Midheaven',ic:'Imum Coeli','true node':'North Node','mean node':'North Node','black moon lilith':'Lilith',bml:'Lilith','anti vertex':'Anti-Vertex',antivertex:'Anti-Vertex',avx:'Anti-Vertex'};
function placementEntries(payload){const known=[payload?.placements,payload?.positions,payload?.points,payload?.bodies].find(v=>v&&typeof v==='object'),raw=known||payload||{};return Array.isArray(raw)?raw.map((item,i)=>[String(item?.name||item?.id||i),item]):Object.entries(raw)}
function longitude(item){if(item?.longitude!=null&&item.longitude!==''&&Number.isFinite(Number(item.longitude)))return((Number(item.longitude)%360)+360)%360;const sign=SIGNS.findIndex(name=>name.toLowerCase()===String(item?.sign||item?.zodiac||'').toLowerCase());if(sign<0)return NaN;return sign*30+Number(item.degree||item.degrees||0)+Number(item.minute||item.minutes||0)/60}
function placementName(key,item){const raw=String(item?.name||item?.label||item?.body||item?.planet||item?.point||key||'').trim();return PLANET_ALIASES[raw.toLowerCase()]||raw.replace(/(^|-)([a-z])/g,(_,dash,ch)=>(dash?' ':'')+ch.toUpperCase())}
function tarotActivations(s=state()){
  const skies=connected(s);if(!skies.length)return[];
  const cards=Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[],byPlanet=new Map(),ledger=new Map();
  cards.forEach(card=>{const p=String(card?.astrology?.planet||'').trim().toLowerCase();if(p&&!byPlanet.has(p))byPlanet.set(p,card)});
  const add=(card,kind,reason,hit)=>{if(!card)return;const id=card.card_id;if(!ledger.has(id))ledger.set(id,{cardId:id,cardName:card.name||'',hits:[]});ledger.get(id).hits.push({kind,reason,...hit})};
  skies.forEach((original,skyIndex)=>{let resolved;try{resolved=window.RelphiSkyCalculation?.resolveReadingSkyHouses(original,houseSystem(s))}catch(_){}const sky=resolved||original;
  placementEntries(sky).forEach(([key,item])=>{if(String(key).startsWith('_')||!item||typeof item!=='object'||Array.isArray(item))return;const lon=longitude(item);if(!Number.isFinite(lon))return;const planet=placementName(key,item),signIndex=Math.floor(lon/30),degree=lon-signIndex*30,decan=Math.min(2,Math.floor(degree/10)),sign=SIGNS[signIndex],hit={skyName:nameOf(original),skyIndex,planet,longitude:lon,sign,degree,decan:decan+1,house:(resolved&&Number.isInteger(Number(item.house??item.houseNumber))&&Number(item.house??item.houseNumber)>=1&&Number(item.house??item.houseNumber)<=12)?Number(item.house??item.houseNumber):null};
    const position=planet+' in '+sign+' at '+Math.floor(degree)+'°'+String(Math.floor((degree%1)*60)).padStart(2,'0')+'′';
    add(byPlanet.get(planet.toLowerCase()),'direct','Direct placement: '+position+'.',hit);
    add(byPlanet.get(SIGN_RULERS[signIndex].toLowerCase()),'sign-ruler',SIGN_RULERS[signIndex]+' rules '+sign+', the sign occupied by '+planet+'.',hit);
    add(byPlanet.get(DECAN_RULERS[signIndex][decan].toLowerCase()),'decan-ruler',DECAN_RULERS[signIndex][decan]+' rules decan '+(decan+1)+' of '+sign+', occupied by '+planet+'.',hit);
    if(EXALTATIONS[signIndex])add(byPlanet.get(EXALTATIONS[signIndex].toLowerCase()),'exaltation',EXALTATIONS[signIndex]+' is exalted in '+sign+', occupied by '+planet+'.',hit);
    const decanCard=cards.find(card=>{const cs=String(card?.astrology?.sign||'').toLowerCase(),span=String(card?.astrology?.degree_span||card?.astrology?.zodiac_range||'');if(card.card_type!=='Pip'||cs!==sign.toLowerCase())return false;const first=Number((span.match(/(\d+)/)||[])[1]);return Number.isFinite(first)&&Math.floor(first/10)===decan});
    add(decanCard,'decan-card',position+' falls in '+sign+' decan '+(decan+1)+'.',hit);
  });
  });
  return Array.from(ledger.values()).map(entry=>({...entry,hitCount:entry.hits.length})).sort((a,b)=>b.hitCount-a.hitCount||a.cardName.localeCompare(b.cardName));
}

const RANGE_PLACEMENT_REFERENTS={sun:'identity',moon:'feelings and emotional needs',mercury:'thought and communication',venus:'values, affection, attraction, and relating',mars:'drive, assertion, conflict, and action',jupiter:'growth, meaning, opportunity, and expansion',saturn:'structure, limits, responsibility, and time',uranus:'disruption',neptune:'imagination, ideals, permeability, and surrender',pluto:'power, depth, elimination, and transformation',chiron:'wound',asc:'immediate presentation and the way life is entered',dsc:'partnership and encounters with the other',mc:'public visibility',ic:'foundation for home and family','north-node':'growth through unfamiliar experience','south-node':'familiar and inherited patterns',lilith:'instinctive autonomy and refusal','part-of-fortune':'fortune and openings',vertex:'consequential encounters','anti-vertex':'what becomes accessible through the back door'};
const RANGE_ASPECT_REFERENTS={conjunction:'union','semi-sextile':'accommodation',octile:'focused friction',sextile:'cooperative opening',quintile:'creative pattern-making',square:'activating pressure',trine:'low-resistance flow','tri-octile':'accumulated friction','bi-quintile':'refined creative pattern-making',quincunx:'continuing adjustment',opposition:'polarity'};
function rangeContains(value,start,end){value=((Number(value)%360)+360)%360;start=((Number(start)%360)+360)%360;end=((Number(end)%360)+360)%360;return start<=end?value>=start&&value<=end:value>=start||value<=end}
function rangeFocus(start,end,s=state()){
  const sky=s.enabled&&s.source==='saved'?selected(s):null;if(!sky)return{start,end,placements:[],aspects:[],configurations:[]};
  const entries=placementEntries(sky).map(([key,item])=>{const value=longitude(item),name=placementName(key,item),id=String(item?.id||item?.glyphId||name).trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return{key,name,id,value,item}}).filter(x=>Number.isFinite(x.value));
  const placementsInRange=entries.filter(x=>rangeContains(x.value,start,end)).map(x=>({...x,referent:RANGE_PLACEMENT_REFERENTS[x.id]||''}));
  const names=new Set(placementsInRange.flatMap(x=>[x.name.toLowerCase(),x.id]));
  const aspects=[];
  document.querySelectorAll('.sky-foundation-relationship-row').forEach(row=>{const left=String(row.dataset.leftPlacement||''),right=String(row.dataset.rightPlacement||'');if(!names.has(left.toLowerCase())&&!names.has(right.toLowerCase()))return;const aspect=String(row.dataset.aspect||'');aspects.push({aspect,left,right,referent:RANGE_ASPECT_REFERENTS[aspect]||'',orb:Number(row.dataset.sourceOrb||row.dataset.phaseError||0),element:row})});
  const configurations=(window.RelphiAspectConfigurations?.patterns||[]).filter(pattern=>pattern.vertices?.some(vertex=>{const id=String(vertex).split(':').pop();return names.has(String(id).toLowerCase())})).map(pattern=>({key:pattern.key,type:pattern.type,vertices:(pattern.vertices||[]).slice(),apex:pattern.apex||null}));
  return{start:Number(start),end:Number(end),placements:placementsInRange,aspects,configurations};
}

// Structured placement labels are shared by Tarot detail and symbol evidence.
// Plain text remains available for copy/export, rather than serializing glyph DOM.
function placementParts(hit){
  const glyph=(identity)=>window.RelphiGlyphComponent?.inlineMarkup(identity,22)||'';
  const planet=hit.planet||hit.p||'',sign=hit.sign||SIGNS[Math.floor(hit.lon/30)]||'',degree=Number(hit.degree??(hit.lon%30)),house=Number(hit.house);
  const minutes=Math.floor((degree%1)*60+1e-8);
  return {body:glyph(planet)+esc(planet)+(hit.retrograde?' Rx':''),sign:glyph(sign)+esc(sign),coordinate:Number.isFinite(degree)?Math.floor(degree)+'°'+String(minutes).padStart(2,'0')+'′':'',badge:house>=1&&house<=12?window.RelphiHouseMedallion?.create(house)?.outerHTML||'':'',sky:esc(hit.skyName||hit.name||'')};
}
function placementMarkup(hit,{includeSky=true}={}){
  const p=placementParts(hit);
  return (includeSky&&p.sky?p.sky+' · ':'')+p.body+(p.sign?' · '+p.sign+' '+esc(p.coordinate):'')+(p.badge?' · '+p.badge:'');
}
function placementTileMarkup(hit,{includeSky=true,includeSign=true,includeHouse=true,referent=''}={}){
  const p=placementParts(hit);
  return '<span class="book-sky-placement-body">'+(referent?'<strong class="book-sky-placement-name">'+p.body+'</strong><span class="book-sky-placement-meaning"> represents '+esc(referent)+'.</span>':p.body)+'</span><span class="book-sky-placement-coordinate">'+[includeSign?p.sign:'',esc(p.coordinate),includeHouse?p.badge:''].filter(Boolean).join(' ')+'</span>'+(includeSky&&p.sky?'<small class="book-sky-placement-sky">'+p.sky+'</small>':'');
}
function evidenceMarkup(hit){
  if(hit.aspect)return placementMarkup(hit.left)+' · '+(window.RelphiGlyphComponent?.inlineMarkup(hit.aspect,22)||'')+esc(hit.aspect)+' · '+placementMarkup(hit.right);
  if(hit.placement)return (hit.cardName?esc(hit.cardName)+' · ':'')+placementMarkup(hit.placement);
  return esc(hit.name);
}
function evidence(query,entryId,{includeAspects=true}={}){
 const C=window.RelphiSymbolCatalog,H=window.RelphiHarmonicOrb,V=window.RelphiPlacementVocab,R=window.RELPHI_SYMBOLIC_REFERENCE;
 if(!C||(includeAspects&&!H))return[];
 const skies=connected(),out=[],all=[],matches=entryId?new Set([entryId]):new Set(C.search(query).map(n=>n.id));
 const slug=n=>String(n||'').toLowerCase().replace(/\s+/g,'-');
 for(let i=0;i<skies.length;i++){
  let sky=skies[i];const name=nameOf(sky);try{sky=window.RelphiSkyCalculation?.resolveReadingSkyHouses(sky,houseSystem())||sky}catch(_){}
  for(const [key,item] of placementEntries(sky)){
   if(String(key).startsWith('_')||!item||typeof item!=='object'||Array.isArray(item))continue;
   const lon=longitude(item);if(!Number.isFinite(lon))continue;const p=placementName(key,item),sign=SIGNS[Math.floor(lon/30)],house=Number(item.house||item.houseNumber),d=Math.floor(lon%30/10)+1,affairs=R?.signAffairs?.[sign];
   const ids=['planet:'+slug(p),'sign:'+slug(sign),'element:'+slug(affairs?.element),'modality:'+slug(affairs?.mode),'decan:'+slug(sign)+'-'+d];if(house>=1&&house<=12)ids.push('house:'+house);
   const a={p,lon,i,name,ids,sign,house,retrograde:!!item.retrograde};all.push(a);
   if(ids.some(id=>matches.has(id)))out.push({name:name+' · '+p+' in '+sign+' '+(lon%30).toFixed(2)+'°',detail:V?.phrase(p,sign,house)||'',score:3,skyIndex:i,placement:a});
  }
 }
 if([...matches].some(id=>id.startsWith('tarot:')))for(const card of tarotActivations())if(matches.has('tarot:'+card.cardId))for(const hit of card.hits)out.push({name:hit.skyName+' · '+card.cardName,detail:hit.reason,score:hit.kind==='decan-card'?4:2,skyIndex:hit.skyIndex,placement:hit,cardName:card.cardName});
 if(includeAspects)for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const a=all[i],b=all[j],cross=a.i!==b.i,luminary=['Sun','Moon'].includes(a.p)||['Sun','Moon'].includes(b.p),limit=cross&&skies.length>2&&!luminary?Math.min(H.getWindow(),4):H.getWindow(),distance=Math.min(Math.abs(a.lon-b.lon),360-Math.abs(a.lon-b.lon));
  for(const aspect of H.aspects){if(!matches.has('aspect:'+aspect.id)&&![...a.ids,...b.ids].some(id=>matches.has(id)))continue;const m=H.metrics(distance,aspect,limit);if(m.active)out.push({name:a.name+' · '+a.p+' '+aspect.id+' '+b.name+' · '+b.p,detail:(cross?'Intersky':'Within sky')+' · '+m.ordinaryOrb.toFixed(2)+'° orb · '+m.phaseError.toFixed(2)+'° harmonic error',score:5+m.coherence,skyIndex:a.i,otherSkyIndex:b.i,aspect:aspect.id,left:a,right:b})}
 }
 return out.sort((a,b)=>b.score-a.score);
}
window.RelphiSkyConnector=Object.freeze({state:()=>({...state()}),context,houseReference,houseSystem,setHouseSystem,tarotActivations,rangeFocus,install,mount,connected,connectedEntries,skyChartHref,evidence,placementMarkup,evidenceMarkup,placementTileMarkup});install();
})();