// Native Sky Chart foundation v2.
// The shared wheel specification is the single geometry source: Sky A is inner, Sky B is outer.
// Collision resolution runs on the detached SVG before insertion, so no corrective geometry is painted.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyFoundationV2)return;
window.__relphiSkyFoundationV2=true;
window.__relphiSkyFoundationV1=true;

const NS='http://www.w3.org/2000/svg';
const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
const ORDER=['sun','moon','asc','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','north-node','south-node','chiron','lilith','part-of-fortune','vertex','anti-vertex','mc','ic','dsc'];
const ANGLE_IDS=new Set(['asc','dsc','mc','ic']);
const REDUNDANT_INTRASKY_PAIRS=new Set(['asc|dsc','ic|mc','north-node|south-node','anti-vertex|vertex']);
const APPROVED_COMPONENT_MASTERS=new Set(['chiron','north-node','south-node','part-of-fortune','vertex','anti-vertex','asc','dsc','mc','ic']);
const ALIASES={rising:'asc',ascendant:'asc',asc:'asc',ac:'asc',descendant:'dsc',dsc:'dsc',dc:'dsc',midheaven:'mc',mc:'mc','imum coeli':'ic',imumcoeli:'ic',ic:'ic',vertex:'vertex',vx:'vertex','anti vertex':'anti-vertex','anti-vertex':'anti-vertex',antivertex:'anti-vertex',avx:'anti-vertex','north node':'north-node',node:'north-node','true node':'north-node','south node':'south-node',fortune:'part-of-fortune','part of fortune':'part-of-fortune',pof:'part-of-fortune'};
const ASPECTS=[{id:'conjunction',angle:0,color:'#e53935'},{id:'semi-sextile',angle:30,color:'#7c9b49'},{id:'octile',angle:45,color:'#b86d43'},{id:'sextile',angle:60,color:'#d3b727'},{id:'quintile',angle:72,color:'#8b6cc2'},{id:'square',angle:90,color:'#d6534d'},{id:'trine',angle:120,color:'#4e9e69'},{id:'tri-octile',angle:135,color:'#9f5944'},{id:'bi-quintile',angle:144,color:'#7655aa'},{id:'quincunx',angle:150,color:'#4b8e88'},{id:'opposition',angle:180,color:'#5961c8'}];
const SIGN_NAMES=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
let lastSignature='',rendering=false,rerender=false,renderingSignature='';

const norm=value=>((Number(value)%360)+360)%360;
const separation=(a,b)=>Math.abs(((a-b+180)%360+360)%360-180);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
function spec(){return window.RelphiSkyWheelSpec||null}
function comparison(){return spec()?.comparison||null}
function geometry(slot){return spec()?.role?.(slot)||null}
function center(){return comparison()?.center||{x:600,y:600}}
function svg(name,attrs){const node=document.createElementNS(NS,name);Object.entries(attrs||{}).forEach(([key,value])=>node.setAttribute(key,String(value)));return node}
function polar(radius,degree){const c=center(),angle=(norm(degree)-180)*Math.PI/180;return{x:c.x+radius*Math.cos(angle),y:c.y+radius*Math.sin(angle)}}
function radialLine(parent,inner,outer,degree,attrs){const a=polar(inner,degree),b=polar(outer,degree),line=svg('line',Object.assign({x1:a.x,y1:a.y,x2:b.x,y2:b.y},attrs||{}));parent.appendChild(line);return line}
function annular(inner,outer,start,end){const span=norm(end-start);if(span<1e-7)return'';const large=span>180?1:0,a=polar(outer,start),b=polar(outer,start+span),c=polar(inner,start+span),d=polar(inner,start);return`M${a.x} ${a.y} A${outer} ${outer} 0 ${large} 1 ${b.x} ${b.y} L${c.x} ${c.y} A${inner} ${inner} 0 ${large} 0 ${d.x} ${d.y} Z`}
function read(key){try{const startup=window.RelphiSkyStartupMode;const raw=typeof startup?.read==='function'?startup.read(key):window.RelphiSkyWorkingStorage.getItem(key);if(raw==null)return null;return typeof raw==='string'?JSON.parse(raw):raw}catch(_){return null}}
function requestedOrb(){const input=document.querySelector('[data-filter="orb"]'),value=Number(input?.value);return Number.isFinite(value)&&value>=0?Math.min(360,value):1}
function source(payload){if(!payload||typeof payload!=='object')return[];const known=[payload.placements,payload.positions,payload.points,payload.bodies].find(value=>value&&typeof value==='object'),raw=known||payload;if(Array.isArray(raw))return raw.map((item,index)=>[String(item?.name||item?.label||item?.id||index),item]);return Object.entries(raw).filter(([key,item])=>item&&typeof item==='object'&&!Array.isArray(item)&&!/^(calcProfile|metadata|profile|location|notes|houseCusps|cusps|houses)$/i.test(key)&&(Number.isFinite(Number(item.longitude))||item.sign||item.zodiac))}
function longitude(item){return window.RelphiSkyCoordinatePrecision.longitude(item)}
function canonicalEntry(key,item){const registry=window.RelphiGlyphRegistry;if(!registry)return null;for(const candidate of[item?.glyphId,item?.id,item?.name,item?.label,item?.body,item?.planet,item?.point,key]){if(candidate==null)continue;const raw=String(candidate).trim(),id=ALIASES[raw.toLowerCase()]||raw,entry=registry.resolve?.(id)||registry.get?.(id);if(entry?.asset||APPROVED_COMPONENT_MASTERS.has(entry?.id))return entry}return null}
const MOTION_BODIES=new Set(['mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','sun','moon','chiron']);
function motionLongitude(id,date){
  if(id==='chiron'){
    try{return window.RelphiChironEphemeris?.longitudeAt?.(date)??NaN}catch(_){return NaN}
  }
  const astronomy=window.Astronomy;
  if(!astronomy)return NaN;
  const name=id.charAt(0).toUpperCase()+id.slice(1);
  try{
    if(id==='moon'&&typeof astronomy.EclipticGeoMoon==='function')return norm(astronomy.EclipticGeoMoon(date).lon);
    return norm(astronomy.Ecliptic(astronomy.GeoVector(name,date,true)).elon);
  }catch(_){return NaN}
}
function retrogradeAtInstant(record,payload){
  if(!MOTION_BODIES.has(record.id))return false;
  const instant=profile(payload).instant;
  const epoch=record.id==='chiron'
    ? window.RelphiChironEphemeris?.instantFor?.(payload)?.getTime()
    : (typeof instant==='string'&&instant?Date.parse(instant):NaN);
  if(!Number.isFinite(epoch))return false;
  // A one-day central difference gives a stable longitude trend even at 0/360.
  const before=motionLongitude(record.id,new Date(epoch-12*3600000));
  const after=motionLongitude(record.id,new Date(epoch+12*3600000));
  if(!Number.isFinite(before)||!Number.isFinite(after))return false;
  return ((after-before+540)%360)-180 < -1e-5;
}
function retrogradeMark(){
  const asset=window.RelphiGlyphRegistry?.get?.('retrograde')?.asset;if(!asset)return 'Rx';return '<img class="sky-rx-master" src="'+asset+'" alt="Retrograde" width="21" height="21" decoding="async">';
}
window.RelphiSkyRetrogradeMark=retrogradeMark;
function recordRetrograde(record,payload){
  const item=record.item;
  if(item&&typeof item==='object'){
    if(typeof item.retrograde==='boolean')return item.retrograde;
    if(typeof item.isRetrograde==='boolean')return item.isRetrograde;
    const motion=String(item.motion??item.direction??'').trim().toLowerCase();
    if(['retrograde','rx','retrograding'].includes(motion))return true;
    if(['direct','stationary-direct','stationary'].includes(motion))return false;
    const speed=item.longitudeSpeed??item.speedLongitude??item.longitudinalSpeed??item.speed??item.velocity;
    if(speed!==null&&speed!==undefined&&speed!==''&&Number.isFinite(Number(speed)))return Number(speed)<0;
  }
  return retrogradeAtInstant(record,payload);
}
function retrogradeForSkyPlacement(slot,id){
  try{
    const payload=JSON.parse(window.RelphiSkyWorkingStorage.getItem(KEYS[slot])||'null');
    if(!payload)return false;
    const record=records(payload).find(item=>item.id===id);
    return record?recordRetrograde(record,payload):false;
  }catch(_){return false}
}
window.RelphiSkyRetrograde={forPlacement:retrogradeForSkyPlacement};
function records(payload){const seen=new Set();return source(payload).map(([key,item])=>{const entry=canonicalEntry(key,item),value=longitude(item);if(!entry||!Number.isFinite(value)||seen.has(entry.id))return null;seen.add(entry.id);return{key,item,entry,id:entry.id,value}}).filter(Boolean).sort((a,b)=>{const ai=ORDER.indexOf(a.id),bi=ORDER.indexOf(b.id);return(ai<0?999:ai)-(bi<0?999:bi)||a.value-b.value})}
function profile(payload){return payload?.calcProfile&&typeof payload.calcProfile==='object'?payload.calcProfile:{}}
function ascendant(payload,list){const record=list.find(item=>item.id==='asc');if(record)return record.value;const value=Number(profile(payload).ascendant??payload?.ascendant??payload?.asc);return Number.isFinite(value)?norm(value):0}
function houseCusps(payload,list){const p=profile(payload);if(p.timeUnknown===true)return[];for(const raw of[p.houseCusps,p.cusps,payload?.houseCusps,payload?.cusps,payload?.houses]){if(!raw)continue;const values=(Array.isArray(raw)?raw:Object.values(raw)).map(item=>typeof item==='object'?Number(item.longitude??item.value??item.cusp):Number(item)).slice(0,12);if(values.length===12&&values.every(Number.isFinite))return values.map(norm)}const asc=ascendant(payload,list),system=String(p.houseSystem||payload?.houseSystem||'whole-sign').toLowerCase(),start=system.includes('whole')?Math.floor(asc/30)*30:asc;return Array.from({length:12},(_,index)=>norm(start+index*30))}
function houseFor(value,cusps){if(!Array.isArray(cusps)||cusps.length!==12)return null;for(let index=0;index<12;index+=1){const start=cusps[index],span=norm(cusps[(index+1)%12]-start)||30;if(norm(value-start)<span)return index+1}return 12}
function coordinate(record){const p=window.RelphiSkyCoordinatePrecision.format(record.value);return{sign:p.signIndex,text:p.text}}
function shell(){let root=document.getElementById('skyFoundationRoot');if(root)return root;const panel=document.getElementById('chartPanel');if(!panel)return null;root=document.createElement('section');root.id='skyFoundationRoot';root.setAttribute('aria-label','Sky Chart foundation');root.innerHTML='<section id="skyFoundationFocus" class="sky-foundation-focus-panel" aria-label="Focus"><header class="sky-foundation-focus-heading"><span class="sky-focus-heading-controls" aria-label="Focus display controls"><span class="sky-focus-presentation"></span></span></header></section><aside id="skyFoundationA" class="sky-foundation-panel" aria-label="Sky A"><header class="sky-foundation-heading"><span class="sky-foundation-slot" style="--slot-color:#c9211e">Sky Card</span><span class="sky-foundation-name"></span></header><div class="sky-foundation-body"></div></aside><section id="skyFoundationComparison" class="sky-foundation-panel" aria-label="Comparison zodiac wheel"><header class="sky-foundation-heading"><span>Comparison</span></header><div id="skyFoundationWheelMount"></div></section><aside id="skyFoundationB" class="sky-foundation-panel" aria-label="Sky B"><header class="sky-foundation-heading"><span class="sky-foundation-slot" style="--slot-color:#2462d0">Sky B</span><span class="sky-foundation-name">Sky B</span></header><div class="sky-foundation-body"></div></aside>';panel.prepend(root);return root}
function masterAvailable(entry){return!!entry&&(!!entry.asset||APPROVED_COMPONENT_MASTERS.has(entry.id))}
async function drawCanonical(parent,id,options){const registry=window.RelphiGlyphRegistry,component=window.RelphiGlyphComponent,entry=registry?.get(id)||registry?.resolve(id);if(!masterAvailable(entry)||!component?.draw)throw new Error('Canonical Master Glyph List entry unavailable: '+id);return component.draw(parent,entry.id,options)}
async function drawBubble(parent,id,options,uncircled=false){const registry=window.RelphiGlyphRegistry,component=window.RelphiGlyphComponent,entry=registry?.get(id)||registry?.resolve(id);if(!masterAvailable(entry)||!component?.createBubble)throw new Error('Canonical Master Glyph List entry unavailable: '+id);const bubble=component.createBubble(parent,entry.id,options);if(uncircled){bubble.circle.style.opacity='0';bubble.circle.setAttribute('aria-hidden','true')}await bubble.ready;return bubble.root}
function glyphFailure(host,error){host.dataset.relphiGlyphError=error?.message||'canonical-glyph-failed';console.error(error)}
function placementHouseMarker(house){const marker=window.RelphiHouseMedallion?.create?.(house,'',false);if(!marker)throw new Error('House medallion source primitive is unavailable.');return marker}
function moonRangeRecords(payload){const range=profile(payload).moonRange;if(profile(payload).timeUnknown!==true||!range?.start||!range?.end)return null;const start=longitude(range.start),end=longitude(range.end);return Number.isFinite(start)&&Number.isFinite(end)?{start,end}:null}
function moonRangeText(payload){const range=moonRangeRecords(payload);if(!range)return'';const format=value=>{const p=window.RelphiSkyCoordinatePrecision.formatPlacement(value);return{sign:p.signIndex,text:p.text,label:`${p.text} ${SIGN_NAMES[p.sign]}`}},start=format(range.start),end=format(range.end);return start.sign===end.sign?`${start.text}–${end.text} ${SIGN_NAMES[start.sign]}`:`${start.label} – ${end.label}`}
// One canonical placement surface for full Sky Cards and Learn angles.
function createPlacementRow({id,name,text='',house=null,color='#332e2a',retrograde=false,tag='div'}){
  const row=document.createElement(tag);
  if(tag==='button')row.type='button';
  row.className='sky-foundation-row';
  row.dataset.canonicalLedgerIdentity=id;
  row.innerHTML=`<svg viewBox="-20 -20 40 40" aria-label="${esc(name)}"></svg><span class="sky-foundation-row-name">${esc(name)}${retrograde?`<span class="sky-placement-rx">${retrogradeMark()}</span>`:''}</span><span class="sky-foundation-coordinate">${esc(text)}</span>${house!=null?`<span class="sky-foundation-house relphi-placement-house-medallion-host" data-house="${house}"></span>`:''}`;
  if(house!=null)row.querySelector('.sky-foundation-house').appendChild(placementHouseMarker(house));
  const host=row.querySelector('svg');
  const ready=drawCanonical(host,id,{radius:16,padding:1,color}).catch(error=>glyphFailure(host,error));
  return {row,ready,coordinate:row.querySelector('.sky-foundation-coordinate')};
}
window.RelphiSkyPlacementRow=Object.freeze({create:createPlacementRow});

/* Placements owns its original ledger and inline rulership disclosure.
   Navigation is presentation state only; wheel selection remains with FoundationInteractions. */
const placementProfiles={A:null,B:null};
const FACE_SUB=['₁','₂','₃'];
const OFFICE_NAMES=['House','Sign','Decan'];
// The symbolic reference owns traditional conditions. Show only the
// applicable ones, in the existing profile toolbar, without empty cells.
const DIGNITY_OFFICES=Object.freeze(['domicile','detriment','exaltation','fall']);
function dignityIcon(office){
  const home=office==='domicile'||office==='detriment';
  const icon=svg('svg',{viewBox:'0 0 40 40','aria-hidden':'true',focusable:'false'});
  icon.append(svg('path',{d:home?'M7 17 L20 5 L33 17 V34 H7 Z':'M20 33 V7 M10 17 L20 7 L30 17',fill:'none',stroke:'currentColor','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round',...((office==='detriment'||office==='fall')?{transform:'rotate(180 20 20)'}:{})}));
  return icon;
}
function profileDignities(p){
  const condition=window.RELPHI_SYMBOLIC_REFERENCE?.traditionalCondition(p.entry.name,SIGN_NAMES[p.sign]);
  if(!condition?.statuses.length)return null;
  const strip=profileElement('span','sky-rulership-dignities');
  for(const office of DIGNITY_OFFICES.filter(key=>condition.statuses.includes(key))){
    const label=office[0].toUpperCase()+office.slice(1);
    const badge=profileElement('span','sky-rulership-dignity');
    badge.dataset.dignity=office;badge.title=label;badge.setAttribute('role','img');badge.setAttribute('aria-label',label);
    badge.append(dignityIcon(office));strip.append(badge);
  }
  return strip;
}
function placementProfileModel(list,cusps,rulership){
  const byId=new Map(list.map(record=>{
    const sign=Math.floor(norm(record.value)/30),decan=Math.floor(norm(record.value)%30/10);
    const house=cusps.length===12?houseFor(record.value,cusps):null;
    const cuspSign=house!=null?Math.floor(norm(cusps[house-1])/30):null;
    return [record.id,{...record,sign,decan,house,cuspSign}];
  }));
  function edges(id){
    const p=byId.get(id);if(!p)return[];
    return [p.cuspSign==null?null:rulership.rulerForSign(p.cuspSign),rulership.rulerForSign(p.sign),rulership.rulerForDecan(p.sign,p.decan)]
      .map((target,office)=>({from:id,target,office,sign:office===0?p.cuspSign:p.sign,decan:office===2?p.decan:null}));
  }
  return {byId,edges,inverse:id=>[...byId.keys()].flatMap(edges).filter(edge=>edge.target===id)};
}
function profileElement(tag,className,text){
  const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;
}
function profileGlyph(id,color='#211d19'){
  const host=svg('svg',{viewBox:'-20 -20 40 40',class:'sky-rulership-glyph','aria-hidden':'true',focusable:'false'});
  drawCanonical(host,id,{radius:16,padding:1,color}).catch(error=>glyphFailure(host,error));
  return host;
}
function profileSign(index){
  return profileGlyph(SIGN_NAMES[index].toLowerCase());
}
function profilePlacement(p,slot){
  const label=profileElement('span','sky-rulership-placement');
  label.append(profileGlyph(p.id,spec()?.SKY?.[slot]||'#c9211e'));
  const sign=profileElement('span','sky-rulership-sign');
  sign.append(profileSign(p.sign),profileElement('span','sky-rulership-face',FACE_SUB[p.decan]));
  label.append(sign);
  if(p.house!=null)label.append(placementHouseMarker(p.house));
  return label;
}
function profileButton(label,handler){
  const button=profileElement('button','sky-rulership-control',label);button.type='button';button.addEventListener('click',handler);return button;
}
function profileTarget(slot,p,source,office,reverse=false){
  const button=profileElement('button','sky-rulership-link');button.type='button';
  Object.assign(button.dataset,{interactive:'placement',sky:slot,placement:p.id,sign:String(p.sign),house:p.house==null?'':String(p.house),rulershipTarget:p.id,rulershipFrom:source||p.id,rulershipOffice:office==null?'':String(office),rulershipReverse:String(reverse)});
  const role=office==null?'Placement':OFFICE_NAMES[office]+(reverse?' governed placement':' ruler');
  button.setAttribute('aria-label',role+': '+p.entry.name+', '+SIGN_NAMES[p.sign]+' decan '+(p.decan+1)+(p.house?' house '+p.house:''));
  button.title=button.getAttribute('aria-label');button.append(profilePlacement(p,slot));return button;
}
function profileEdge(slot,state,edge,reverse=false){
  const target=state.model.byId.get(reverse?edge.from:edge.target);
  const cell=profileElement('div','sky-rulership-edge');
  if(edge.sign!=null){
    const basis=profileElement('span','sky-rulership-basis');
    basis.append(profileSign(edge.sign));
    if(edge.decan!=null){
      basis.append(profileElement('span','sky-rulership-face',FACE_SUB[edge.decan]));
      if(!reverse&&edge.target){
        // Fixed office glyph; the colored placement below remains the actual
        // sky constituent that the existing navigation follows.
        const fixed=profileGlyph(edge.target,'#000');
        fixed.classList.add('sky-rulership-fixed-face');
        const name=window.RelphiGlyphRegistry?.get(edge.target)?.name||edge.target;
        const office=profileElement('span','sky-rulership-fixed-face-office');
        office.dataset.decanRuler=edge.target;office.title='Decan ruler: '+name;office.setAttribute('role','img');office.setAttribute('aria-label',office.title);
        office.append(fixed);basis.append(office);
      }
    }
    basis.append(profileElement('span','',reverse?'←':'→'));
    cell.append(basis);
  }
  if(target)cell.append(profileTarget(slot,target,reverse?edge.target:edge.from,edge.office,reverse));
  else cell.append(profileElement('span','sky-rulership-unavailable','—'));
  return cell;
}
function profileRow(state,id){
  return [...state.ledger.querySelectorAll(':scope > .sky-foundation-row')].find(row=>row.dataset.canonicalLedgerIdentity===id)||null;
}
function renderPlacementProfiles(slot,focus=false){
  const state=placementProfiles[slot];if(!state||!state.ledger.isConnected)return;
  const {host,ledger,model}=state;
  const step=state.trail.at(-1),p=model.byId.get(step?.id),row=p?profileRow(state,p.id):null;
  ledger.querySelectorAll(':scope > .sky-foundation-row[data-canonical-ledger-identity]').forEach(node=>{
    node.setAttribute('aria-expanded',String(node===row));node.querySelector(':scope>.sky-core-metathesis')?.remove();
    if(node!==row)node.removeAttribute('aria-controls');
    else if(coreRulerSigns(p.id).length)node.append(coreMetathesisHeader(p.id));
  });
  if(!row){host.remove();host.replaceChildren();return}
  // The original coordinate row is the profile header. Keep every other
  // placement and the Chart Angles/house system section in their original DOM.
  host.id='skyRulershipProfile'+slot;row.setAttribute('aria-controls',host.id);
  host.style.order=row.style.order||'0';
  row.after(host);host.replaceChildren();host.setAttribute('aria-label',p.entry.name+' rulerships');
  const referent=window.RelphiSkyVocab?.describeFocus?.('placement',p.id)?.description;
  if(referent)host.append(profileElement('p','sky-core-constituent-referent',referent));
  const signs=coreRulerSigns(p.id);
  if(signs.length)host.append(corePlanetHands(p.id,signs,{
    slot,state,
    chartRuler:state.cusps.length===12?window.RelphiSkyCardHitsStructure.rulerForSign(Math.floor(norm(state.cusps[0])/30)):null,
    housesForSign:sign=>state.cusps.map((lon,i)=>Math.floor(norm(lon)/30)===sign?i+1:null).filter(h=>h!==null),
    knownHouses:state.cusps.length===12
  }));
  const top=profileElement('div','sky-rulership-toolbar');
  const heading=profileElement('h3','sky-rulership-heading','Rulerships');heading.tabIndex=-1;top.append(heading);
  const dignity=profileDignities(p);if(dignity)top.append(dignity);
  if(state.trail.length>1){
    top.append(profileButton('← Back',()=>{
      state.trail.pop();renderPlacementProfiles(slot,true);
      window.RelphiSkyFoundationInteractions?.selectProfilePlacement?.(slot,state.trail.at(-1).id);
    }));
  }
  const close=profileButton('×',()=>window.RelphiSkyFoundationInteractions?.clearProfileSelection?.());
  close.setAttribute('aria-label','Close rulership profile');top.append(close);host.append(top);
  if(state.trail.length>1){
    const trail=profileElement('nav','sky-rulership-trail');trail.setAttribute('aria-label','Rulership path');
    state.trail.forEach((item,i)=>{
      if(i)trail.append(profileElement('span','',item.office==null?'›':OFFICE_NAMES[item.office]+(item.reverse?' ↤ ':' → ')));
      const record=model.byId.get(item.id);if(!record)return;
      const link=profileButton('',()=>{
        state.trail=state.trail.slice(0,i+1);renderPlacementProfiles(slot,true);
        window.RelphiSkyFoundationInteractions?.selectProfilePlacement?.(slot,item.id);
      });
      link.append(profileGlyph(item.id,spec()?.SKY?.[slot]||'#c9211e'));link.setAttribute('aria-label',record.entry.name);
      if(i===state.trail.length-1)link.setAttribute('aria-current','page');trail.append(link);
    });
    host.append(trail);
  }
  if(state.trail.slice(0,-1).some(x=>x.id===p.id))host.append(profileElement('p','sky-rulership-cycle',step.from===p.id?'↻ Self-rulership':'↻ Returning circuit'));
  // Three offices, one compact glyph-only row. Each cell is a doorway
  // to the target's original placement row, not a second placement ledger.
  const table=profileElement('table','sky-rulership-matrix');
  table.setAttribute('aria-label','Immediate rulers');
  const header=table.createTHead().insertRow(),body=table.createTBody().insertRow();
  for(const edge of model.edges(p.id)){
    const th=profileElement('th','',OFFICE_NAMES[edge.office]);th.scope='col';header.append(th);
    body.insertCell().append(profileEdge(slot,state,edge));
  }
  host.append(table);
  const inverse=profileElement('details','sky-rulership-inverse');
  inverse.open=state.inverseOpen===true;
  const summary=profileElement('summary','','Governs');inverse.append(summary);
  inverse.addEventListener('toggle',()=>{if(inverse.isConnected)state.inverseOpen=inverse.open});
  if(signs.length){
    const focus=profileButton('Focus ruler & jurisdiction',()=>window.RelphiSkyFoundationInteractions?.toggleProfileRuler?.(slot,p.id));
    focus.dataset.fullRulerFocus=p.id;focus.dataset.sky=slot;
    const locked=window.RelphiSkyFoundationInteractions?.captureFocus?.()?.lockedState;
    focus.setAttribute('aria-pressed',String(locked?.kind==='ruler'&&locked.sky===slot&&locked.value===p.entry.name));
    inverse.append(focus);
  }
  const edges=model.inverse(p.id);
  for(let office=0;office<3;office++){
    const group=profileElement('section','sky-rulership-group');
    group.append(profileElement('h4','',OFFICE_NAMES[office]));
    const contents=profileElement('div','sky-rulership-group-links');
    for(const edge of edges.filter(e=>e.office===office))contents.append(profileEdge(slot,state,edge,true));
    if(!contents.childElementCount)contents.append(profileElement('span','sky-rulership-unavailable','—'));
    group.append(contents);inverse.append(group);
  }
  host.append(inverse);
  if(focus){heading.focus({preventScroll:true});row.scrollIntoView({block:'nearest',inline:'nearest'})}
}
function mountPlacementProfiles(slot,mount,ledger,list,cusps,payload){
  const ruler=window.RelphiSkyCardHitsStructure;
  if(!ruler?.rulerForSign||!ruler?.rulerForDecan||!list.length){placementProfiles[slot]=null;return}
  const previous=placementProfiles[slot],key=JSON.stringify([payload?.metadata?.savedSkyId,payload?.name,list.map(p=>[p.id,p.value]),cusps]);
  const sameSky=previous?.key===key;
  const host=profileElement('section','sky-rulership-view');
  placementProfiles[slot]={key,host,ledger,model:placementProfileModel(list,cusps,ruler),cusps,trail:sameSky?previous.trail:[],inverseOpen:sameSky?previous.inverseOpen:false};
  renderPlacementProfiles(slot);
}
function clearPlacementProfiles(except=null){
  for(const slot of ['A','B']){
    if(slot===except)continue;
    const state=placementProfiles[slot];if(!state||!state.trail.length)continue;
    state.trail=[];state.inverseOpen=false;renderPlacementProfiles(slot);
  }
}
window.RelphiSkyPlacementProfiles=Object.freeze({
  navigate(node){
    const slot=node.dataset.sky,state=placementProfiles[slot],id=node.dataset.rulershipTarget;
    if(!state||!state.model.byId.has(id))return false;
    const from=node.dataset.rulershipFrom,office=node.dataset.rulershipOffice===''?null:Number(node.dataset.rulershipOffice),reverse=node.dataset.rulershipReverse==='true';
    if(!state.trail.length)state.trail=[{id:from,office:null}];
    state.trail.push({id,from,office,reverse});state.inverseOpen=false;
    clearPlacementProfiles(slot);renderPlacementProfiles(slot,true);return true;
  },
  selectFromChart(slot,id){
    const state=placementProfiles[slot];if(!state||!state.ledger.isConnected||!state.model.byId.has(id))return;
    clearPlacementProfiles(slot);
    if(state.trail.at(-1)?.id===id)return;
    state.trail=[{id,office:null}];state.inverseOpen=false;renderPlacementProfiles(slot);
  },
  clear:clearPlacementProfiles
});


// Learn constituents are identities, not fabricated placements. Reuse the
// canonical ledger row and the rulership glyph/medallion primitives.
const CORE_PAIRS={asc:'dsc',dsc:'asc',mc:'ic',ic:'mc','north-node':'south-node','south-node':'north-node',vertex:'anti-vertex','anti-vertex':'vertex'};
// The Learn index is grouped by type, independently of actual sky ordering.
// One continuous Learn ledger in the Full Sky Card's visible sequence.
const CORE_CONSTITUENT_ORDER=Object.freeze(['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','chiron','lilith','part-of-fortune','vertex','anti-vertex','north-node','south-node','asc','dsc','mc','ic']);
function coreConstituentIds(){return CORE_CONSTITUENT_ORDER.filter(id=>masterAvailable(window.RelphiGlyphRegistry?.get?.(id)||window.RelphiGlyphRegistry?.resolve?.(id)))}
function coreRulerSigns(id){const name=window.RelphiGlyphRegistry?.get?.(id)?.name||id;return window.RelphiSkyCardHitsStructure?.templateRulerSigns?.(name)||[]}
function coreExpandable(id){return coreConstituentIds().includes(id)}

// A sign's intrinsic identity, its chart-dependent house, and its opposite
// ruler are distinct. All hand navigation uses the existing constituent lock.
function metathesisIcon(kind){
  const host=svg('svg',{viewBox:'0 0 64 64',class:'sky-core-metathesis-icon','aria-hidden':'true',focusable:'false'});
  const group=svg('g',{stroke:'currentColor','stroke-width':2.5,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
  const circle=(x,y,filled,r=6)=>svg('circle',{cx:x,cy:y,r,fill:filled?'currentColor':'none'});
  if(kind==='exchange'){
    group.append(svg('path',{d:'M16 16 L48 48 M16 48 L27 37 M37 27 L48 16'}),circle(11,11,true),circle(11,53,false),circle(53,11,false),circle(53,53,true));
  }else if(kind==='repetition'){
    group.append(svg('path',{d:'M17 11 H47 M17 53 H47'}),circle(11,11,true),circle(53,11,true),circle(11,53,false),circle(53,53,false));
  }else{
    group.append(svg('path',{d:'M16 16 L32 32 L16 48 M32 32 H46'}),circle(11,11,true),circle(11,53,false),circle(53,32,false,7),svg('path',{d:'M46 32 A7 7 0 0 0 60 32 Z',stroke:'none',fill:'currentColor'}));
  }
  host.append(group);return host;
}
function metathesisFamily(id){
  if(['mars','venus'].includes(id))return 'exchange';
  if(['mercury','jupiter'].includes(id))return 'repetition';
  return 'convergence';
}
function coreMajorArt(kind,key){
  const card=window.RelphiSkyCardHitsStructure?.templateMajorCard?.(kind,key);
  if(!card)return profileElement('span','sky-core-hand-art sky-core-art-unavailable','Art unavailable');
  const img=profileElement('img','sky-core-hand-art');img.src=card.src;img.alt=card.title;img.decoding='async';return img;
}
function coreHandButton(className,label){
  const button=profileElement('button',className);button.type='button';button.setAttribute('aria-label',label);button.title=label;return button;
}
// Metathesis marks are symbolic family identifiers, not navigation controls.
function coreMetathesisHeader(id){
  const family=metathesisFamily(id),label=family.charAt(0).toUpperCase()+family.slice(1);
  const mark=profileElement('span','sky-core-metathesis');mark.dataset.metathesis=family;
  mark.setAttribute('role','img');mark.setAttribute('aria-label',label);mark.title=label;
  mark.append(metathesisIcon(family));return mark;
}
function corePlanetHands(id,signs,context){
  const shared=window.RelphiSkyCardHitsStructure,entry=window.RelphiGlyphRegistry.get(id),name=entry?.name||id;
  const stage=profileElement('div','sky-core-hands');stage.setAttribute('aria-label',name+' domicile hands');
  const makeHand=(polarity)=>{
    const side=polarity==='yin'?'left':'right',sign=signs.find(i=>i%2===(polarity==='yin'?1:0));
    const hand=profileElement('div','sky-core-hand');hand.dataset.hand=polarity;
    hand.append(profileElement('span','sky-core-hand-label',side==='left'?'Yin':'Yang'));
    if(sign===undefined){
      const partner=id==='sun'?'moon':'sun',partnerName=window.RelphiGlyphRegistry.get(partner)?.name||partner;
      const destination=context.state?.model.byId.get(partner);
      const ghost=context.slot?(destination?profileTarget(context.slot,destination,id,null):profileElement('span')):coreHandButton('','Complementary luminary: '+partnerName);
      ghost.className='sky-core-sign-unit sky-core-hand-partner';
      ghost.replaceChildren();
      if(!context.slot)ghost.dataset.coreConstituent=partner;
      ghost.dataset.coreLuminaryPartner=partner;
      if(context.slot&&!destination)ghost.setAttribute('aria-label',partnerName+' placement unavailable');
      const placeholder=profileElement('span','sky-core-hand-art sky-core-hand-placeholder');
      placeholder.append(profileGlyph(partner),profileElement('span','',partnerName));
      ghost.append(placeholder,profileElement('span','sky-core-hand-caption',context.slot&&!destination?partnerName+' unavailable':'Go to '+partnerName));
      hand.append(ghost);return hand;
    }
    const signName=SIGN_NAMES[sign],houses=context.housesForSign(sign);
    const unit=coreHandButton('sky-core-sign-unit','Explore '+signName);
    unit.dataset.coreHandSign=String(sign);
    if(context.slot)Object.assign(unit.dataset,{interactive:'sign',sign:String(sign)});
    else Object.assign(unit.dataset,{coreJumpSign:String(sign),coreJumpView:'signs'});
    const identity=profileElement('span','sky-core-hand-caption');identity.append(profileSign(sign),profileElement('span','',signName));
    unit.append(coreMajorArt('sign',sign),identity);hand.append(unit);
    for(const house of houses){
      const houseLink=coreHandButton('sky-core-hand-house','House '+house+' ruled through '+signName);
      if(context.slot)Object.assign(houseLink.dataset,{interactive:'house',sky:context.slot,house:String(house)});
      else Object.assign(houseLink.dataset,{coreJumpSign:String(sign),coreJumpView:'houses'});
      houseLink.append(profileElement('span','','House'),placementHouseMarker(house));hand.append(houseLink);
    }
    if(!houses.length)hand.append(profileElement('span','sky-core-hand-no-house',context.knownHouses?'No house cusp':'House unknown'));
    return hand;
  };
  const planet=profileElement('div','sky-core-hand sky-core-hand-planet');
  planet.append(profileElement('span','sky-core-hand-label','Planet'),coreMajorArt('planet',name));
  const identity=profileElement('span','sky-core-hand-caption');identity.append(profileGlyph(id),profileElement('span','',name));planet.append(identity);
  if(context.chartRuler===id)planet.append(profileElement('span','sky-core-chart-ruler-tag','Chart Ruler'));
  stage.append(makeHand('yin'),planet,makeHand('yang'));return stage;
}
function learnConstituentProfile(id,asc){
    const vocab=window.RelphiSkyVocab?.describeFocus?.('placement',id),entry=window.RelphiGlyphRegistry.get(id);
    const profile=profileElement('section','sky-rulership-view sky-core-constituent-profile');profile.setAttribute('aria-label',(vocab?.name||entry?.name||id)+' constituents');
    profile.id='skyCoreConstituentProfile-'+id;
    if(vocab?.description)profile.append(profileElement('p','sky-core-constituent-referent',vocab.description));
    const signs=coreRulerSigns(id);
    if(signs.length)profile.append(corePlanetHands(id,signs,{housesForSign:sign=>[(sign-asc+12)%12+1],knownHouses:true,chartRuler:window.RelphiSkyCardHitsStructure.rulerForSign(asc)}));
    const pair=CORE_PAIRS[id];
    if(pair){
      const other=window.RelphiSkyVocab?.describeFocus?.('placement',pair),line=profileElement('div','sky-core-pair');
      const button=profileElement('button','sky-rulership-link');button.type='button';button.dataset.coreConstituent=pair;button.setAttribute('aria-label',other?.name||pair);button.append(profileGlyph(pair),profileElement('span','',other?.name||pair));line.append(button);
      if(other?.description)line.append(profileElement('p','sky-core-constituent-referent',other.description));
      profile.append(line);
    }
    return profile;
}
function renderLearnConstituents(target,asc,selected){
  const ledger=profileElement('div','sky-foundation-ledger sky-core-constituents');
  for(const id of coreConstituentIds()){
    const vocab=window.RelphiSkyVocab?.describeFocus?.('placement',id),entry=window.RelphiGlyphRegistry.get(id),active=id===selected;
    const {row}=createPlacementRow({id,name:vocab?.name||entry?.name||id,tag:'button'});
    row.querySelector('.sky-foundation-coordinate').remove();
    const signs=coreRulerSigns(id);
    row.dataset.coreConstituent=id;if(signs.length)row.dataset.coreRuler=entry.name;row.setAttribute('aria-expanded',String(active));row.classList.toggle('is-selected',active);
    row.setAttribute('aria-label',vocab?.name||entry?.name||id);
    const tile=profileElement('div','sky-core-constituent-tile');
    tile.dataset.constituentTile=id;tile.dataset.expanded=String(active);
    const header=profileElement('div','sky-core-constituent-header');header.append(row);
    if(active&&signs.length)row.append(coreMetathesisHeader(id));
    tile.append(header);
    if(active){
      row.setAttribute('aria-controls','skyCoreConstituentProfile-'+id);
      tile.append(learnConstituentProfile(id,asc));
    }
    ledger.append(tile);
  }
  target.replaceChildren(ledger);
}
window.RelphiSkyLearnConstituents=Object.freeze({render:renderLearnConstituents,expandable:coreExpandable});
function renderCard(slot,payload,list,cusps){const panel=document.getElementById(`skyFoundation${slot}`);if(!panel)return[];const label=window.RelphiSkyStartupMode?.compareMode?.()?`Sky ${slot}`:'Sky Card';panel.querySelector('.sky-foundation-slot').textContent=label;panel.setAttribute('aria-label',label);panel.querySelector('.sky-foundation-name').textContent=payload?.name||'';const refs=window.RelphiSkyCardShell?.ensure?.(slot,payload),mount=refs?.placements||panel.querySelector('.sky-foundation-body');mount.replaceChildren();const moonRange=moonRangeRecords(payload);if(!list.length&&!moonRange){mount.innerHTML='<p class="sky-foundation-empty">No approved canonical placements are available for this sky.</p>';return[]}const ledger=document.createElement('div');ledger.className='sky-foundation-ledger';mount.appendChild(ledger);const color=spec()?.SKY?.[slot]||'#333',jobs=[],hasHouses=profile(payload).timeUnknown!==true;list.forEach(record=>{const position=window.RelphiSkyCoordinatePrecision.formatPlacement(record.value),house=hasHouses?houseFor(record.value,cusps):null,{row,ready}=createPlacementRow({id:record.id,name:record.entry.name,text:position.full,house,color,retrograde:recordRetrograde(record,payload)});ledger.appendChild(row);jobs.push(ready)});if(moonRange){const entry=window.RelphiGlyphRegistry?.resolve?.('moon')||window.RelphiGlyphRegistry?.get?.('moon'),row=document.createElement('div');row.className='sky-foundation-row sky-foundation-row--range';row.dataset.placement='moon-range';row.innerHTML=`<svg viewBox="-20 -20 40 40" aria-label="Moon"></svg><span class="sky-foundation-row-name">Moon</span><span class="sky-foundation-coordinate">${esc(moonRangeText(payload))}</span><span class="sky-foundation-range-note">Without a known time, the Moon’s position can only be narrowed to this range.</span>`;const mercuryRow=[...ledger.children].find(node=>String(node.querySelector?.('.sky-foundation-row-name')?.textContent||'').trim()==='Mercury');if(mercuryRow)ledger.insertBefore(row,mercuryRow);else ledger.appendChild(row);const host=row.querySelector('svg');if(entry?.id)jobs.push(drawCanonical(host,entry.id,{radius:16,padding:1,color}).catch(error=>glyphFailure(host,error)))}mountPlacementProfiles(slot,mount,ledger,list,hasHouses?cusps:[],payload);return jobs}
function relationships(a,b){const harmonic=window.RelphiHarmonicOrb,aspects=harmonic?.aspects||[],limit=harmonic?.maxWindow??12,result=[];for(const left of a)for(const right of b)for(const aspect of aspects){const relation=harmonic?.relation?.(left,right,aspect,separation(left.value,right.value),limit);if(relation)result.push(relation)}return result.sort((x,y)=>x.phaseError-y.phaseError||x.harmonicOrder-y.harmonicOrder||x.orb-y.orb)}
function redundantIntraskyPair(left,right){return REDUNDANT_INTRASKY_PAIRS.has([String(left||''),String(right||'')].sort().join('|'))}
function intraskyRelationships(list,slot){const harmonic=window.RelphiHarmonicOrb,aspects=harmonic?.aspects||[],windowValue=Number(harmonic?.maxWindow)||12,result=[];for(let i=0;i<list.length;i+=1)for(let j=i+1;j<list.length;j+=1){const left=list[i],right=list[j];if(redundantIntraskyPair(left.id,right.id))continue;const distance=separation(left.value,right.value);aspects.forEach(aspect=>{const relation=harmonic?.relation?.(left,right,aspect,distance,windowValue);if(relation)result.push({...relation,scope:slot==='A'?'intra-a':'intra-b'})})}return result.sort((a,b)=>a.phaseError-b.phaseError||a.harmonicOrder-b.harmonicOrder||a.orb-b.orb)}
function aspectLine(layer,relation,leftSky,rightSky,relationIndex,cuspsA,cuspsB){const radius=Math.max(1,geometry('A').inner-1),from=polar(radius,relation.left.value),to=polar(radius,relation.right.value),leftCusps=leftSky==='A'?cuspsA:cuspsB,rightCusps=rightSky==='A'?cuspsA:cuspsB;const attrs={x1:from.x,y1:from.y,x2:to.x,y2:to.y,stroke:relation.aspect.color,class:'sky-foundation-aspect','data-aspect':relation.aspect.id,'data-left-placement':relation.left.id,'data-right-placement':relation.right.id,'data-left-sky':leftSky,'data-right-sky':rightSky,'data-relationship-mode':leftSky===rightSky?`${leftSky}-${rightSky}`:'A-B','data-orb':relation.orb.toFixed(6),...(leftCusps.length===12?{'data-left-house':houseFor(relation.left.value,leftCusps)}:{}),...(rightCusps.length===12?{'data-right-house':houseFor(relation.right.value,rightCusps)}:{}),'data-left-sign':Math.floor(norm(relation.left.value)/30),'data-right-sign':Math.floor(norm(relation.right.value)/30),'data-interactive':'aspect','data-focus-piece':'aspect',tabindex:'0',role:'button'};if(relationIndex!=null)attrs['data-relation-index']=String(relationIndex);if(Number.isFinite(relation.harmonicOrder))attrs['data-harmonic-order']=String(relation.harmonicOrder);if(Number.isFinite(relation.harmonicNumerator))attrs['data-harmonic-numerator']=String(relation.harmonicNumerator);if(Number.isFinite(relation.phaseError))attrs['data-phase-error']=relation.phaseError.toFixed(6);if(Number.isFinite(relation.harmonicCoherence??relation.coherence))attrs['data-harmonic-coherence']=Number(relation.harmonicCoherence??relation.coherence).toFixed(8);attrs['aria-label']=`Sky ${leftSky} ${relation.left.entry?.name||relation.left.id} ${relation.aspect.id} Sky ${rightSky} ${relation.right.entry?.name||relation.right.id}`;const line=svg('line',attrs);layer.appendChild(line);return line}
function segmentDistance(point,a,b){const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;if(l2<=1e-9)return Math.hypot(point.x-a.x,point.y-a.y);const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/l2));return Math.hypot(point.x-(a.x+t*dx),point.y-(a.y+t*dy))}
function circleCollision(a,b,clearance){return Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r+clearance}
function squareCircle(square,circle,clearance){const dx=Math.max(Math.abs(square.x-circle.x)-square.half,0),dy=Math.max(Math.abs(square.y-circle.y)-square.half,0);return Math.hypot(dx,dy)<circle.r+clearance}
function squareSquare(a,b,clearance){return Math.abs(a.x-b.x)<a.half+b.half+clearance&&Math.abs(a.y-b.y)<a.half+b.half+clearance}
function obstacleCollision(candidate,obstacles,clearance){return obstacles.some(obstacle=>obstacle.kind==='square'?squareSquare(candidate,obstacle,clearance):squareCircle(candidate,obstacle,clearance))}
function houseLayer(parent,slot,cusps,g,obstacles,template=false){if(!Array.isArray(cusps)||cusps.length!==12)return;const colors=spec()?.COLORS||[],color=spec()?.SKY?.[slot]||'#333',opacity=comparison()?.houseFillOpacity??.5,dividers=[];cusps.forEach((start,index)=>{const end=cusps[(index+1)%12],mid=start+(norm(end-start)||30)/2;parent.appendChild(svg('path',{d:annular(g.inner,g.outer,start,end),fill:colors[index]||'#ddd','fill-opacity':opacity,class:'sky-foundation-house-sector','data-sky':slot,'data-house':String(index+1),'data-house-cusp-start':String(norm(start)),'data-house-cusp-end':String(norm(end))}));const attrs={stroke:template?'#000':color,class:template?'sky-foundation-learn-divider':'sky-foundation-divider',...(template?{'stroke-width':1,'vector-effect':'non-scaling-stroke','pointer-events':'none'}:{})};if(template)dividers.push([end,attrs]);else radialLine(parent,g.inner,g.outer,end,attrs);const p=polar((g.inner+g.outer)/2,mid),text=svg('text',{x:p.x,y:p.y,class:'sky-foundation-house-number'});text.textContent=String(index+1);parent.appendChild(text);obstacles.push({kind:'circle',x:p.x,y:p.y,r:11})});dividers.forEach(([end,attrs])=>radialLine(parent,g.inner,g.outer,end,attrs))}
function addZodiac(layer,obstacles,jobs,zodiacGeometry=null){const shared=spec(),z=zodiacGeometry||comparison()?.zodiac;if(!shared||!z)return;const glyphLane=Number.isFinite(Number(z.glyphLane))?Number(z.glyphLane):(Number(z.inner)+Number(z.outer))/2;for(let index=0;index<12;index+=1){const id=shared.SIGNS[index],start=index*30;layer.appendChild(svg('path',{d:annular(z.inner,z.outer,start,start+30),fill:shared.COLORS[index],'fill-opacity':z.fillOpacity,class:'sky-foundation-sign-sector','data-sign':String(index),'data-zodiac-sign':id}));radialLine(layer,z.inner,z.outer,start,{stroke:'#423b35','stroke-width':'1.35','vector-effect':'non-scaling-stroke'});const p=polar(glyphLane,start+15),radius=Number(z.glyphRadius)||19,host=svg('g',{transform:`translate(${p.x} ${p.y})`,class:'sky-foundation-sign-glyph','data-zodiac-sign':id,'data-sign-glyph-lane':glyphLane});layer.appendChild(host);obstacles.push({kind:'circle',x:p.x,y:p.y,r:radius+1});jobs.push(drawBubble(host,id,{radius,padding:1,color:'#171717',strokeWidth:z.strokeWidth||2.35},true).catch(error=>glyphFailure(host,error)))}}
function addOrdinary(layerLeaders,layerPlacements,slot,list,cusps,g,obstacles,jobs){const color=spec()?.SKY?.[slot]||'#333',lane=Number(g.placement?.[0]),bubbleRadius=Number(comparison()?.placementBubbleRadius)||17.2;if(!Number.isFinite(lane))return;list.filter(record=>!ANGLE_IDS.has(record.id)).forEach(record=>{const exact=polar(g.degree,record.value),display=polar(lane,record.value);layerLeaders.appendChild(svg('line',{x1:display.x,y1:display.y,x2:exact.x,y2:exact.y,stroke:color,class:'sky-foundation-leader','data-sky':slot,'data-placement':record.id,'data-exact-longitude':record.value.toFixed(8)}));const host=svg('g',{transform:`translate(${display.x} ${display.y})`,'data-sky':slot,'data-placement':record.id,'data-house':houseFor(record.value,cusps)||'','data-placement-lane':lane,'data-display-longitude':record.value.toFixed(8),'data-exact-longitude':record.value.toFixed(8)});layerPlacements.appendChild(host);obstacles.push({kind:'circle',x:display.x,y:display.y,r:bubbleRadius});jobs.push(drawBubble(host,record.id,{radius:Number(comparison()?.placementRadius)||16,padding:1,color,fill:'#fffdf8',strokeWidth:2.35}).catch(error=>glyphFailure(host,error)))})}
function addUnknownMoonRange(layerLeaders,layerPlacements,slot,payload,g,obstacles,jobs){
  const range=moonRangeRecords(payload);if(!range)return;
  const color=spec()?.SKY?.[slot]||'#333',lane=Number(g.placement?.[0]),degree=Number(g.degree),bubbleRadius=Number(comparison()?.placementBubbleRadius)||17.2;
  if(!Number.isFinite(lane)||!Number.isFinite(degree))return;
  const span=norm(range.end-range.start),mid=norm(range.start+span/2),bandHalf=4.5,bandInner=Math.max(1,degree-bandHalf),bandOuter=degree+bandHalf,path=annular(bandInner,bandOuter,range.start,range.end);
  if(path)layerLeaders.appendChild(svg('path',{d:path,fill:color,'fill-opacity':'.28',stroke:color,'stroke-width':'1.4','vector-effect':'non-scaling-stroke',class:'sky-foundation-moon-range','data-sky':slot,'data-placement':'moon-range','data-focus-piece':'leader','data-range-start':range.start.toFixed(8),'data-range-end':range.end.toFixed(8)}));
  const tickHalf=9;[range.start,range.end].forEach(value=>radialLine(layerLeaders,degree-tickHalf,degree+tickHalf,value,{stroke:color,'stroke-width':'2.6','vector-effect':'non-scaling-stroke',class:'sky-foundation-moon-range-boundary','data-sky':slot,'data-placement':'moon-range','data-focus-piece':'leader'}));
  const exact=polar(degree,mid),display=polar(lane,mid);layerLeaders.appendChild(svg('line',{x1:display.x,y1:display.y,x2:exact.x,y2:exact.y,stroke:color,'stroke-dasharray':'4 3',class:'sky-foundation-leader sky-foundation-moon-range-leader','data-sky':slot,'data-placement':'moon-range','data-focus-piece':'leader','data-range-midpoint':mid.toFixed(8)}));
  const host=svg('g',{transform:`translate(${display.x} ${display.y})`,'data-sky':slot,'data-placement':'moon-range','data-focus-piece':'placement','data-placement-lane':lane,'data-range-start':range.start.toFixed(8),'data-range-end':range.end.toFixed(8),'aria-label':'Moon range'});
  layerPlacements.appendChild(host);obstacles.push({kind:'circle',x:display.x,y:display.y,r:bubbleRadius});jobs.push(drawBubble(host,'moon',{radius:Number(comparison()?.placementRadius)||16,padding:1,color,fill:'#fffdf8',strokeWidth:2.35}).catch(error=>glyphFailure(host,error)));
}
function addAngles(layerLeaders,layerPlacements,slot,list,cusps,g,obstacles,jobs){const color=spec()?.SKY?.[slot]||'#333',frameRadius=19,half=frameRadius+1.2,clearance=6,angleGap=Number(comparison()?.angleGap)||17;list.filter(record=>ANGLE_IDS.has(record.id)).forEach(record=>{let chosen=null;for(const lane of g.angle||[]){const p=polar(lane,record.value),candidate={kind:'square',x:p.x,y:p.y,half};if(lane-half-clearance<=g.inner||lane+half+clearance>=g.outer||obstacleCollision(candidate,obstacles,clearance))continue;chosen={lane,p,candidate};break}if(!chosen){const lane=Number(g.angle?.[0]),p=polar(lane,record.value);chosen={lane,p,candidate:{kind:'square',x:p.x,y:p.y,half},fallback:true}}const labelSide=g.side==='inner'?chosen.lane-12:chosen.lane+12,lineStart=Math.min(g.edge,labelSide),lineEnd=Math.max(g.edge,labelSide);if(lineEnd>lineStart){const attrs={stroke:color,class:'sky-foundation-angle-axis','stroke-width':'1','vector-effect':'non-scaling-stroke','data-sky':slot,'data-placement':record.id,'data-angle':record.id,'data-exact-longitude':record.value.toFixed(8),'data-angle-lane':chosen.lane,'data-axis-extreme':g.side,'data-axis-edge-radius':g.edge};const gapStart=chosen.lane-12,gapEnd=chosen.lane+12;if(lineStart<gapStart)radialLine(layerLeaders,lineStart,Math.min(lineEnd,gapStart),record.value,attrs);if(lineEnd>gapEnd)radialLine(layerLeaders,Math.max(lineStart,gapEnd),lineEnd,record.value,attrs)}const host=svg('g',{transform:`translate(${chosen.p.x} ${chosen.p.y})`,'data-sky':slot,'data-placement':record.id,'data-angle-axis':'true','data-house':houseFor(record.value,cusps)||'','data-angle-lane':chosen.lane,'data-angle-longitude':record.value.toFixed(8),'data-exact-longitude':record.value.toFixed(8),'data-angle-extreme':g.side,'data-angle-lane-fallback':chosen.fallback?'true':'false'});layerPlacements.appendChild(host);obstacles.push(chosen.candidate);jobs.push(drawBubble(host,record.id,{radius:frameRadius,padding:1,color,strokeWidth:2.35},true).then(root=>{const outline=svg('rect',{x:-frameRadius,y:-12,width:frameRadius*2,height:24,fill:'none',stroke:color,'stroke-width':1,'vector-effect':'non-scaling-stroke','pointer-events':'none','aria-hidden':'true'});root.insertBefore(outline,root.firstChild);const tangent=norm(record.value+270);root.setAttribute('transform',`${root.getAttribute('transform')||''} rotate(${tangent})`.trim());return root}).catch(error=>glyphFailure(host,error)))})}
function interruptHouseDividersAtAngles(layers){const chart=layers.placements.closest('svg');const originals=['a-houses','b-houses','leaders'].flatMap(name=>layers[name]?Array.from(layers[name].querySelectorAll(name==='leaders'?'.sky-foundation-angle-axis':'.sky-foundation-divider')).map(line=>({line,parent:line.parentNode})):[]);originals.forEach(({line})=>line.remove());let drawn=[];function refresh(){if(!chart.isConnected)return;drawn.forEach(line=>line.remove());drawn=[];const boxes=Array.from(layers.placements.querySelectorAll('[data-angle-axis="true"]')).filter(host=>{const style=getComputedStyle(host);return !host.hidden&&style.display!=='none'&&style.visibility!=='hidden'}).map(host=>{const angle=Number(host.dataset.angleLongitude),lane=Number(host.dataset.angleLane);return Number.isFinite(angle)&&Number.isFinite(lane)?{center:polar(lane,angle),theta:norm(angle+270)*Math.PI/180}:null}).filter(Boolean);for(const {line,parent} of originals){const x1=Number(line.getAttribute('x1')),y1=Number(line.getAttribute('y1')),x2=Number(line.getAttribute('x2')),y2=Number(line.getAttribute('y2'));let intervals=[[0,1]];for(const box of boxes){const dx=x2-x1,dy=y2-y1,co=Math.cos(box.theta),si=Math.sin(box.theta),ox=x1-box.center.x,oy=y1-box.center.y,px=ox*co+oy*si,py=-ox*si+oy*co,vx=dx*co+dy*si,vy=-dx*si+dy*co;let lo=0,hi=1,hit=true;for(const [p,v,h] of [[px,vx,19],[py,vy,12]]){if(Math.abs(v)<1e-9){if(Math.abs(p)<h)continue;hit=false;break}const aa=(-h-p)/v,bb=(h-p)/v;lo=Math.max(lo,Math.min(aa,bb));hi=Math.min(hi,Math.max(aa,bb))}if(!hit||hi<=lo)continue;intervals=intervals.flatMap(([a,b])=>b<=lo||a>=hi?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([u,v])=>v-u>1e-7))}for(const [a,b] of intervals){const part=line.cloneNode(false);part.setAttribute('x1',String(x1+(x2-x1)*a));part.setAttribute('y1',String(y1+(y2-y1)*a));part.setAttribute('x2',String(x1+(x2-x1)*b));part.setAttribute('y2',String(y1+(y2-y1)*b));parent.appendChild(part);drawn.push(part)}}}let pending=false;const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh()})};const observer=new MutationObserver(schedule);observer.observe(chart,{attributes:true,subtree:true,attributeFilter:['class','style','hidden']});const events=['relphi:sky-filter-wheel-focus-changed','relphi:sky-placement-multiselect-changed','relphi:sky-house-multiselect-changed','relphi:sky-aspect-multiselect-changed'];events.forEach(name=>window.addEventListener(name,schedule));const cleanup=new MutationObserver(()=>{if(chart.isConnected)return;observer.disconnect();cleanup.disconnect();events.forEach(name=>window.removeEventListener(name,schedule))});cleanup.observe(document.getElementById('skyFoundationWheelMount'),{childList:true});requestAnimationFrame(refresh)}
function buildWheel(listA,listB,cuspsA,cuspsB){const shared=spec(),cmp=comparison(),gA=geometry('A'),gB=geometry('B');if(!shared||!cmp||!gA||!gB)throw new Error('Shared Sky wheel specification is unavailable.');const noHousesA=cuspsA.length!==12,noHousesB=cuspsB.length!==12,z={...cmp.zodiac,inner:noHousesA?gA.inner:cmp.zodiac.inner,outer:noHousesB?gB.outer:cmp.zodiac.outer,glyphRadius:cmp.zodiac.glyphRadius+(noHousesA&&noHousesB?4:0)},leaderA=Math.abs(Number(gA.placement?.[0])-Number(gA.degree)),leaderB=Math.abs(Number(gB.placement?.[0])-Number(gB.degree)),gANoHouses=noHousesA?{...gA,inner:z.inner,outer:z.outer,degree:noHousesB?z.inner:z.outer,placement:gA.placement.map((radius,index)=>(noHousesB?z.inner:z.outer)+(noHousesB?1:-1)*(index===0?leaderA:Math.abs(Number(radius)-Number(gA.degree)))),edge:noHousesB?z.inner:z.outer,side:noHousesB?'inner':'outer'}:gA,gBNoHouses=noHousesB?{...gB,inner:z.inner,outer:z.outer,degree:noHousesA?z.outer:z.inner,placement:gB.placement.map((radius,index)=>(noHousesA?z.outer:z.inner)+(noHousesA?-1:1)*(index===0?leaderB:Math.abs(Number(radius)-Number(gB.degree)))),edge:noHousesA?z.outer:z.inner,side:noHousesA?'outer':'inner'}:gB,houseGeometry=noHousesA&&noHousesB?'none':noHousesA?'b-only':noHousesB?'a-only':'comparison',c=center(),outerRadius=Math.max(gANoHouses.outer,gBNoHouses.outer,z.outer),chart=svg('svg',{viewBox:cmp.viewBox.join(' '),role:'img','aria-label':'Sky A and Sky B rainbow comparison wheel',class:'sky-foundation-wheel relphi-canonical-ready','data-ring-order':'A-inner-B-outer','data-inner-sky':'A','data-outer-sky':'B','data-wheel-spec':'relphi-sky-wheel-v1','data-house-geometry':houseGeometry});chart.appendChild(svg('circle',{cx:c.x,cy:c.y,r:outerRadius+8,fill:'#fffdf8',stroke:'rgba(31,27,24,.14)'}));const layers={};['a-houses','zodiac','b-houses','ticks','aspects','outlines','leaders','placements'].forEach(name=>{layers[name]=svg('g',{'data-layer':name});chart.appendChild(layers[name])});const jobs=[],obstacles=[];houseLayer(layers['a-houses'],'A',cuspsA,gANoHouses,obstacles);houseLayer(layers['b-houses'],'B',cuspsB,gBNoHouses,obstacles);addZodiac(layers.zodiac,obstacles,jobs,z);[gANoHouses.inner,z.inner,z.outer,gBNoHouses.outer].filter((radius,index,list)=>list.indexOf(radius)===index).forEach(radius=>layers.outlines.appendChild(svg('circle',{cx:c.x,cy:c.y,r:radius,class:'sky-foundation-ring'})));for(let degree=0;degree<360;degree+=1){const length=degree%10===0?12:degree%5===0?8:5,className=degree%10===0?'sky-foundation-tick sky-foundation-tick-major':'sky-foundation-tick';const tickA=gANoHouses.side==='inner'?[gANoHouses.degree,gANoHouses.degree+length]:[gANoHouses.degree-length,gANoHouses.degree],tickB=gBNoHouses.side==='inner'?[gBNoHouses.degree,gBNoHouses.degree+length]:[gBNoHouses.degree-length,gBNoHouses.degree];radialLine(layers.ticks,tickA[0],tickA[1],degree,{class:className});radialLine(layers.ticks,tickB[0],tickB[1],degree,{class:className})}relationships(listA,listB).forEach(relation=>aspectLine(layers.aspects,relation,'A','B',null,cuspsA,cuspsB));intraskyRelationships(listA,'A').forEach((relation,index)=>aspectLine(layers.aspects,relation,'A','A',`AA-${index}`,cuspsA,cuspsB));intraskyRelationships(listB,'B').forEach((relation,index)=>aspectLine(layers.aspects,relation,'B','B',`BB-${index}`,cuspsA,cuspsB));addOrdinary(layers.leaders,layers.placements,'A',listA,cuspsA,gANoHouses,obstacles,jobs);addUnknownMoonRange(layers.leaders,layers.placements,'A',read(KEYS.A),gANoHouses,obstacles,jobs);addOrdinary(layers.leaders,layers.placements,'B',listB,cuspsB,gBNoHouses,obstacles,jobs);addUnknownMoonRange(layers.leaders,layers.placements,'B',read(KEYS.B),gBNoHouses,obstacles,jobs);addAngles(layers.leaders,layers.placements,'A',listA,cuspsA,gANoHouses,obstacles,jobs);addAngles(layers.leaders,layers.placements,'B',listB,cuspsB,gBNoHouses,obstacles,jobs);interruptHouseDividersAtAngles(layers);window.RelphiPlacementCollisionOrder?.arrange?.(chart);chart.dataset.finalGeometryReady='true';return{chart,jobs}}
function buildSingleWheel(listA,cuspsA,slot='A',template=false){
  // Any lone working sky inhabits the same physical standalone (Sky A) layout.
  // slot controls the source, color, houses and aspects — never the radial lanes.
  const shared=spec(),cmp=comparison(),gA=geometry('A');
  if(!shared||!cmp||!gA)throw new Error('Shared Sky wheel specification is unavailable.');

  const noHousesA=!Array.isArray(cuspsA)||cuspsA.length!==12;
  const c=center();
  const canonicalLeaderGap=Math.abs(Number(gA.placement?.[0])-Number(gA.degree));
  const unknownOuter=cmp.zodiac.outer+(Number(cmp.placementBubbleRadius)||19.7);
  const unknownSignGlyphLane=(gA.inner+unknownOuter)/2;
  const z=noHousesA
    ?{...cmp.zodiac,inner:gA.inner,outer:unknownOuter,glyphRadius:cmp.zodiac.glyphRadius+4,glyphLane:unknownSignGlyphLane}
    :cmp.zodiac;
  const unknownPlacementLane=z.outer-canonicalLeaderGap;
  const gStandalone=noHousesA
    ?{...gA,inner:z.inner,outer:z.outer,degree:z.outer,placement:gA.placement.map(()=>unknownPlacementLane),edge:z.outer,side:'inner'}
    :gA;

  const placementOuter=Math.max(...(gStandalone.placement||[]).map(Number).filter(Number.isFinite),z.outer);
  const outerRadius=Math.max(z.outer,gStandalone.outer,placementOuter+(Number(cmp.placementBubbleRadius)||19.7));
  const pad=24,standaloneViewBox=[c.x-outerRadius-pad,c.y-outerRadius-pad,(outerRadius+pad)*2,(outerRadius+pad)*2];
  const chart=svg('svg',{
    viewBox:standaloneViewBox.join(' '),
    role:'img',
    'aria-label':`Sky ${slot} zodiac wheel`,
    class:'sky-foundation-wheel relphi-canonical-ready',
    'data-ring-order':noHousesA?`${slot}-zodiac-expanded-placements-inner-edge`:`${slot}-houses-inner-zodiac-outer`,
    'data-inner-sky':slot,
    'data-wheel-spec':'relphi-sky-wheel-v1',
    'data-single-sky':slot,
    'data-wheel-geometry':noHousesA?'standalone-unknown-time':'standalone',
    'data-single-sky-placement-lane':String(gStandalone.placement?.[0]??''),
    'data-single-sky-degree-radius':String(gStandalone.degree??''),
    'data-single-sky-inner-radius':String(gStandalone.inner??''),
    'data-single-sky-outer-radius':String(gStandalone.outer??''),
    'data-single-sky-sign-glyph-lane':String(noHousesA?z.glyphLane:'')
  });

  chart.appendChild(svg('circle',{
    cx:c.x,cy:c.y,
    r:noHousesA?z.inner:outerRadius+8,
    fill:'#fffdf8',
    stroke:noHousesA?'none':'rgba(31,27,24,.14)',
    'data-wheel-background':noHousesA?'unknown-time-center':'standalone'
  }));
  const layers={};
  ['a-houses','b-houses','zodiac','ticks','aspects','outlines','leaders','placements'].forEach(name=>{
    layers[name]=svg('g',{'data-layer':name});chart.appendChild(layers[name]);
  });
  const jobs=[],obstacles=[];

  if(!noHousesA)houseLayer(layers[slot==='A'?'a-houses':'b-houses'],slot,cuspsA,gStandalone,obstacles,template);
  addZodiac(layers.zodiac,obstacles,jobs,z);

  const outlineRadii=noHousesA?[z.inner,z.outer]:[gStandalone.inner,z.inner,z.outer];
  [...new Set(outlineRadii.map(Number).filter(Number.isFinite))].forEach(radius=>{
    layers.outlines.appendChild(svg('circle',{cx:c.x,cy:c.y,r:radius,class:'sky-foundation-ring'}));
  });

  for(let degree=0;degree<360;degree+=1){
    const length=degree%10===0?12:degree%5===0?8:5;
    const className=degree%10===0?'sky-foundation-tick sky-foundation-tick-major':'sky-foundation-tick';
    radialLine(layers.ticks,gStandalone.degree-length,gStandalone.degree,degree,{class:className});
  }

  const aspectRadius=Math.max(1,geometry('A').inner-1);
  intraskyRelationships(listA,slot).forEach((relation,index)=>{
    const from=polar(aspectRadius,relation.left.value),to=polar(aspectRadius,relation.right.value);
    const attrs={
      x1:from.x,y1:from.y,x2:to.x,y2:to.y,
      stroke:relation.aspect.color,
      class:'sky-foundation-aspect',
      'data-aspect':relation.aspect.id,
      'data-left-placement':relation.left.id,
      'data-right-placement':relation.right.id,
      'data-left-sky':slot,
      'data-right-sky':slot,
      'data-relationship-mode':`${slot}-${slot}`,
      'data-orb':relation.orb.toFixed(6),
      ...(noHousesA?{}:{'data-left-house':houseFor(relation.left.value,cuspsA),'data-right-house':houseFor(relation.right.value,cuspsA)}),
      'data-left-sign':Math.floor(norm(relation.left.value)/30),
      'data-right-sign':Math.floor(norm(relation.right.value)/30),
      'data-interactive':'aspect',
      'data-focus-piece':'aspect',
      'data-relation-index':`${slot}${slot}-${index}`,
      tabindex:'0',
      role:'button',
      'aria-label':`Sky ${slot} ${relation.left.entry?.name||relation.left.id} ${relation.aspect.id} Sky ${slot} ${relation.right.entry?.name||relation.right.id}`
    };
    if(Number.isFinite(relation.harmonicOrder))attrs['data-harmonic-order']=String(relation.harmonicOrder);
    if(Number.isFinite(relation.harmonicNumerator))attrs['data-harmonic-numerator']=String(relation.harmonicNumerator);
    if(Number.isFinite(relation.phaseError))attrs['data-phase-error']=relation.phaseError.toFixed(6);
    if(Number.isFinite(relation.harmonicCoherence??relation.coherence))attrs['data-harmonic-coherence']=Number(relation.harmonicCoherence??relation.coherence).toFixed(8);
    layers.aspects.appendChild(svg('line',attrs));
  });

  addOrdinary(layers.leaders,layers.placements,slot,listA,cuspsA,gStandalone,obstacles,jobs);
  if(!template)addUnknownMoonRange(layers.leaders,layers.placements,slot,read(KEYS[slot]),gStandalone,obstacles,jobs);
  if(!noHousesA)addAngles(layers.leaders,layers.placements,slot,listA,cuspsA,gStandalone,obstacles,jobs);
  if(!template)interruptHouseDividersAtAngles(layers);

  window.RelphiPlacementCollisionOrder?.arrange?.(chart);
  chart.dataset.finalGeometryReady='true';
  return{chart,jobs};
}
function learnAscendantIndex(){
  const value=Number(document.documentElement.dataset.skyLearnAscendant||0);
  return Number.isInteger(value)&&value>=0&&value<12?value:0;
}
function buildLearnWheel(){
  // Learn is sign geometry, not fabricated natal placements.
  const start=learnAscendantIndex()*30;
  const cusps=Array.from({length:12},(_,index)=>norm(start+index*30));
  const result=buildSingleWheel([],cusps,'A',true);
  const chart=result.chart;
  const lines=chart.querySelector('[data-layer="aspects"]');
  const byStep=['','semi-sextile','sextile','square','trine','quincunx','opposition'];
  const byAspect=Object.fromEntries(ASPECTS.map(aspect=>[aspect.id,aspect]));
  // The sign-sector midpoint determines the ANGLE; the white disk bounds
  // the endpoints. No aspect stroke may enter either rainbow ring.
  const radius=Math.max(1,geometry('A').inner-1);
  for(let i=0;i<12;i+=1)for(let j=i+1;j<12;j+=1){
    const steps=Math.min(j-i,12-(j-i)),id=byStep[steps],aspect=byAspect[id];
    if(!aspect)continue;
    const left=polar(radius,i*30+15),right=polar(radius,j*30+15);
    lines.appendChild(svg('line',{x1:left.x,y1:left.y,x2:right.x,y2:right.y,
      stroke:aspect.color,class:'sky-foundation-aspect',
      'data-aspect':id,'data-left-placement':SIGN_NAMES[i].toLowerCase(),
      'data-right-placement':SIGN_NAMES[j].toLowerCase(),
      'data-left-sky':'A','data-right-sky':'B','data-relationship-mode':'A-B',
      'data-orb':'0.000000','data-left-sign':String(i),'data-right-sign':String(j),
      'data-interactive':'aspect','data-focus-piece':'aspect','data-learn-relation':'true',
      tabindex:'0',role:'button',
      'aria-label':SIGN_NAMES[i]+' '+id+' '+SIGN_NAMES[j]}));
  }
  chart.dataset.skyExperience='learn';
  chart.setAttribute('aria-label','Zodiac template: twelve signs and twelve houses');
  const selectedAscendant=learnAscendantIndex();
  chart.dataset.learnAscendant=String(selectedAscendant);
  chart.querySelectorAll('.sky-foundation-sign-sector').forEach(node=>node.setAttribute('fill-opacity','1'));
  return result;
}
function mountLearnWheel(mount,chart){
  const previous=mount.querySelector(':scope > .sky-foundation-wheel[data-learn-ascendant]');
  const oldLayer=previous?.querySelector('[data-layer="a-houses"]'),newLayer=chart.querySelector('[data-layer="a-houses"]');
  const from=Number(previous?.dataset.learnAscendant),to=Number(chart.dataset.learnAscendant);
  let residual=0;
  if(oldLayer){
    const oldShape=oldLayer.querySelector('.sky-foundation-house-sector');
    const transform=oldShape?getComputedStyle(oldShape).transform:'none';
    if(transform&&transform!=='none'){const matrix=new DOMMatrixReadOnly(transform);residual=Math.atan2(matrix.b,matrix.a)*180/Math.PI}
  }
  if(previous?.dataset.skyExperience==='learn'&&oldLayer&&newLayer){
    // Zodiac and by-sign aspect geometry do not change when houses rotate.
    // Preserve the mounted wheel and all existing isolation/filter classes.
    oldLayer.replaceWith(newLayer);
    previous.dataset.learnAscendant=chart.dataset.learnAscendant;
    window.RelphiSkyFoundationInteractions?.syncLearnHouseRing?.();
  }else mount.replaceChildren(chart);
  if(!oldLayer||!newLayer||!Number.isFinite(from)||!Number.isFinite(to)||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const offset=((from*30+residual-to*30+180)%360+360)%360-180;
  if(Math.abs(offset)<.01)return;
  const c=center();
  // Rotate the sector/divider geometry only. Numerals travel on the same
  // arc by translation alone. No ancestor of a numeral is rotated.
  const numbers=[...newLayer.querySelectorAll('.sky-foundation-house-number')];
  // Keep paths direct children of the house layer for the shared interaction
  // annotator: animate each existing shape instead of introducing a wrapper.
  const timing={duration:700,easing:'cubic-bezier(.22,.61,.36,1)',iterations:1};
  const frames=Array.from({length:61},(_,i)=>({offset:i/60,angle:offset*(1-i/60)}));
  const startTime=document.timeline.currentTime;
  for(const shape of [...newLayer.children].filter(node=>!numbers.includes(node))){
    shape.style.transformOrigin=c.x+'px '+c.y+'px';
    const animation=shape.animate([{transform:'rotate('+offset+'deg)'},{transform:'rotate(0deg)'}],timing);
    animation.startTime=startTime;
  }
  for(const number of numbers){
    const x=Number(number.getAttribute('x'))-c.x,y=Number(number.getAttribute('y'))-c.y;
    const keyframes=frames.map(frame=>{const a=frame.angle*Math.PI/180;return{offset:frame.offset,transform:'translate('+(x*Math.cos(a)-y*Math.sin(a)-x)+'px,'+(x*Math.sin(a)+y*Math.cos(a)-y)+'px)'}});
    const animation=number.animate(keyframes,timing);animation.startTime=startTime;
  }
}
function signature(a,b){try{return JSON.stringify([a,b,requestedOrb(),window.RelphiSkyStartupMode?.readMode?.(),learnAscendantIndex()])}catch(_){return String(Date.now())}}
function whereWhenEditing(){return document.documentElement.dataset.skyWhereWhenEditing==='true'}
async function backfillKnownTimeChiron(slot,payload){
  const provider=window.RelphiChironEphemeris,profile=payload?.calcProfile;
  if(!payload?.placements||!profile?.instant||profile.timeUnknown===true||!provider?.completePayload||provider.hasChiron(payload.placements))return;
  try{if(await provider.completePayload(payload))window.RelphiSkyWorkingStorage.setItem(KEYS[slot],JSON.stringify(payload))}
  catch(error){console.warn('Chiron backfill failed for Sky '+slot,error)}
}
async function render(force=false){if(!force&&whereWhenEditing()&&window.RelphiSkyStartupMode?.readMode?.()!=='learn'&&!(records(read(KEYS.A)).length===0&&records(read(KEYS.B)).length>0))return;if(rendering){const queuedSignature=signature(read(KEYS.A),read(KEYS.B));if(queuedSignature!==renderingSignature)rerender=true;return}const root=shell();if(!root)return;const registry=window.RelphiGlyphRegistry,component=window.RelphiGlyphComponent;if(!registry||!component?.draw||!component?.createBubble||!spec()){setTimeout(()=>render(true),20);return}rendering=true;rerender=false;let renderSucceeded=false;renderingSignature=signature(read(KEYS.A),read(KEYS.B));try{const payloadA=read(KEYS.A),payloadB=read(KEYS.B);await backfillKnownTimeChiron('A',payloadA);await backfillKnownTimeChiron('B',payloadB);const nextSignature=signature(payloadA,payloadB);renderingSignature=nextSignature;if(!force&&nextSignature===lastSignature)return;const listA=records(payloadA),listB=records(payloadB),cuspsA=houseCusps(payloadA,listA),cuspsB=houseCusps(payloadB,listB),cardJobs=[...renderCard('A',payloadA,listA,cuspsA),...renderCard('B',payloadB,listB,cuspsB)],mount=document.getElementById('skyFoundationWheelMount');if(window.RelphiSkyStartupMode?.readMode?.()==='learn'){const wheel=buildLearnWheel();await Promise.allSettled(wheel.jobs);mountLearnWheel(mount,wheel.chart)}else if(!listA.length&&listB.length){delete mount.dataset.comparisonYieldedToSingleSky;const wheel=buildSingleWheel(listB,cuspsB,'B');await Promise.allSettled([...cardJobs,...wheel.jobs]);if(records(read(KEYS.B)).length)mount.replaceChildren(wheel.chart);else rerender=true}else if(!listA.length){const wheel=buildLearnWheel();wheel.chart.dataset.skyExperience='learn';await Promise.allSettled(wheel.jobs);mount.replaceChildren(wheel.chart)}else if(!listB.length){delete mount.dataset.comparisonYieldedToSingleSky;const wheel=buildSingleWheel(listA,cuspsA);await Promise.allSettled([...cardJobs,...wheel.jobs]);if(!records(read(KEYS.B)).length)mount.replaceChildren(wheel.chart);else rerender=true}else{delete mount.dataset.comparisonYieldedToSingleSky;const wheel=buildWheel(listA,listB,cuspsA,cuspsB);await Promise.allSettled([...cardJobs,...wheel.jobs]);if(records(read(KEYS.B)).length)mount.replaceChildren(wheel.chart);else{const single=buildSingleWheel(listA,cuspsA);await Promise.allSettled(single.jobs);mount.replaceChildren(single.chart)}}root.setAttribute('aria-busy','false');lastSignature=nextSignature;renderSucceeded=true;window.dispatchEvent(new Event('relphi:sky-foundation-ready'))}catch(error){console.error('Sky Chart foundation render failed:',error);const mount=document.getElementById('skyFoundationWheelMount');if(records(read(KEYS.B)).length)mount.innerHTML='<p class="sky-foundation-empty">The canonical foundation could not render.</p>';else window.dispatchEvent(new CustomEvent('relphi:sky-comparison-yielded',{detail:{mode:'A-A',error:true}}))}finally{rendering=false;renderingSignature='';if(renderSucceeded&&(rerender||signature(read(KEYS.A),read(KEYS.B))!==lastSignature))requestAnimationFrame(()=>render())}}
function start(){shell();void render(true);window.addEventListener('storage',event=>{if((!event.key||event.key===KEYS.A||event.key===KEYS.B)&&!whereWhenEditing())void render()});window.addEventListener('relphi:sky-orb-limit-changed',()=>{if(!whereWhenEditing())void render()});window.addEventListener('relphi:sky-experience-changed',()=>void render(true));window.addEventListener('relphi:sky-learn-ascendant-changed',()=>void render(true));window.addEventListener('relphi:sky-where-when-committed',()=>void render());window.addEventListener('relphi:sky-working-slot-cleared',()=>void render(true));window.addEventListener('relphi:sky-b-removed',()=>void render());window.addEventListener('relphi:sky-b-restored',()=>void render());window.addEventListener('relphi:sky-session-recovered',()=>{if(!whereWhenEditing())void render(true)});window.addEventListener('relphi:saved-sky-loaded',()=>{if(!whereWhenEditing())void render()})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();