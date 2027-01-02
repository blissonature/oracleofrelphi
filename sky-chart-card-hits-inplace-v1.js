// Card Hits presentation refinement: relationship-style ruler expansion and progressive House detail.
(function(){
'use strict';
if(window.__relphiSkyCardHitsInplaceV4)return;
window.__relphiSkyCardHitsInplaceV4=true;
window.__relphiSkyCardHitsInplaceV3=true;
window.__relphiSkyCardHitsInplaceV2=true;
window.__relphiSkyCardHitsInplaceV1=true;

const NS='http://www.w3.org/2000/svg';
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const FALLBACK={Sun:'the_sun',Moon:'the_high_priestess',Mercury:'the_magician',Venus:'the_empress',Mars:'the_tower',Jupiter:'wheel_of_fortune',Saturn:'the_world'};
const FACE_SEQUENCE=['Mars','Sun','Venus','Mercury','Moon','Saturn','Jupiter'];
const TIP_KEY='relphiSkyCardHitsHouseProgressiveTipV1';
const HOUSE_MEANINGS={
  1:'self, body, identity, appearance, and the way one enters life',
  2:'resources, money, possessions, values, livelihood, and self-worth',
  3:'communication, learning, siblings, neighbors, local movement, and everyday exchange',
  4:'home, family, roots, ancestry, private life, and foundational belonging',
  5:'creativity, pleasure, romance, children, play, and self-expression',
  6:'work, service, routines, health, maintenance, and practical care',
  7:'partnership, contracts, one-to-one relationships, and encounters with the other',
  8:'shared resources, debts, inheritance, intimacy, crisis, and transformation',
  9:'higher learning, philosophy, religion, publishing, long journeys, and the search for meaning',
  10:'vocation, public life, reputation, authority, achievement, and visible direction',
  11:'friends, groups, networks, alliances, hopes, and collective aims',
  12:'retreat, seclusion, hidden matters, surrender, endings, and what operates behind the scenes'
};
const SIGN_MEANINGS={
  Aries:'initiative, directness, courage, impulse, and beginning',
  Taurus:'embodiment, value, pleasure, endurance, and material continuity',
  Gemini:'language, exchange, curiosity, movement, and multiplicity',
  Cancer:'care, protection, memory, belonging, and attachment',
  Leo:'radiance, creativity, pride, loyalty, and recognition',
  Virgo:'discernment, service, refinement, repair, and usefulness',
  Libra:'relationship, balance, fairness, dialogue, and mutual recognition',
  Scorpio:'intensity, secrecy, survival, bonding, and emotional truth',
  Sagittarius:'meaning, faith, exploration, philosophy, and freedom',
  Capricorn:'structure, responsibility, endurance, mastery, and worldly form',
  Aquarius:'systems, reform, collective intelligence, detachment, and future orientation',
  Pisces:'surrender, imagination, compassion, permeability, and release'
};
const PLANET_MEANINGS={
  Sun:'identity, vitality, and conscious purpose',
  Moon:'feelings, instincts, memory, and emotional needs',
  Mercury:'thought, perception, language, and communication',
  Venus:'values, attraction, affection, pleasure, and relating',
  Mars:'drive, assertion, desire, conflict, and action',
  Jupiter:'growth, confidence, meaning, opportunity, and expansion',
  Saturn:'structure, limits, responsibility, time, and commitment'
};
const openHouse={A:null,B:null};
const views=new WeakMap();
const norm=v=>((Number(v)%360)+360)%360;

function tarotCards(){return Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[]}
function values(v){return String(v||'').split(',').map(x=>x.trim()).filter(Boolean)}
function byId(id){return tarotCards().find(c=>c.card_id===id||c.stable_symbol_id===id)||null}
function planetCard(planet){return tarotCards().find(c=>c.arcana==='Major'&&values(c.astrology?.planet).includes(planet))||byId(FALLBACK[planet])}
function signCard(sign){const wanted=String(sign||'').trim().toLowerCase();return tarotCards().find(c=>c.arcana==='Major'&&values(c.astrology?.sign).some(v=>v.toLowerCase()===wanted))||null}
function cardName(card){return String(card?.systems?.golden_dawn_rws?.display_name||card?.name||card?.title||card?.card_name||card?.card_id||'Card').replace(/_/g,' ')}
function thumb(card){
  if(!card)return'';
  const id=encodeURIComponent(card.card_id||card.stable_symbol_id||'');
  return new URL(`assets/tarot/rws/${id}.webp`,document.baseURI).href;
}
function titleCase(v){const s=String(v||'');return s?s[0].toUpperCase()+s.slice(1):''}
function formatLongitude(value){
  let minutes=Math.round(norm(value)*60)%(360*60);
  if(minutes<0)minutes+=360*60;
  const si=Math.floor(minutes/(30*60))%12;
  const within=minutes-si*30*60;
  return `${Math.floor(within/60)}°${String(within%60).padStart(2,'0')}′ ${SIGNS[si]}`;
}
function formatDegree(value){
  let minutes=Math.round(norm(value)*60)%(360*60);
  if(minutes<0)minutes+=360*60;
  const si=Math.floor(minutes/(30*60))%12,within=minutes-si*30*60;
  return `${Math.floor(within/60)}°${String(within%60).padStart(2,'0')}′`;
}
function signIndexAt(value){return Math.floor(norm(value)/30)%12}
function houseLegs(cusps,house){
  if(!cusps||!Number.isFinite(house)||house<1||house>12)return[];
  const start=norm(cusps[house-1]);
  let end=norm(cusps[house%12]);
  if(end<=start)end+=360;
  const legs=[];
  let cursor=start,guard=0;
  while(cursor<end-1e-8&&guard++<14){
    const normalized=norm(cursor+1e-8);
    const signIndex=Math.floor(normalized/30)%12;
    const cycle=Math.floor(cursor/360)*360;
    let signEnd=cycle+(signIndex+1)*30;
    if(signIndex===11&&signEnd<=cursor+1e-8)signEnd+=360;
    while(signEnd<=cursor+1e-8)signEnd+=360;
    const legEnd=Math.min(end,signEnd);
    legs.push({sign:SIGNS[signIndex].toLowerCase(),start:cursor,end:legEnd});
    cursor=legEnd;
  }
  return legs;
}
function ordinalHouse(house){const n=Number(house),mod100=n%100,suffix=(mod100>=11&&mod100<=13)?'th':n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th';return `${n}${suffix} House`}
function faceLord(sign,decan){const si=SIGNS.findIndex(s=>s.toLowerCase()===String(sign||'').toLowerCase()),d=Number(decan);if(si<0||!Number.isFinite(d))return'';return FACE_SEQUENCE[(si*3+Math.max(0,Math.min(2,Math.trunc(d))))%FACE_SEQUENCE.length]}

const {glyphHost,hydrateHouseGlyphs,signRuler}=window.RelphiSkyCardHitsStructure;

function ensureStyles(){
  if(document.getElementById('skyCardHitsInplaceV4Styles'))return;
  document.getElementById('skyCardHitsInplaceV3Styles')?.remove();
  document.getElementById('skyCardHitsInplaceV2Styles')?.remove();
  document.getElementById('skyCardHitsInplaceV1Styles')?.remove();
  const style=document.createElement('style');style.id='skyCardHitsInplaceV4Styles';
  style.textContent=`
.sky-card-rulers-grid>.sky-card-ruler-detail.sky-card-ruler-detail-inline{grid-column:1/-1;margin:0;min-width:0;animation:skyCardHitsInlineOpen .14s ease-out}
@keyframes skyCardHitsInlineOpen{from{opacity:.35;transform:translateY(-3px)}to{opacity:1;transform:none}}
.sky-card-house-row[data-ruler-spans-enhanced="true"]{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:0!important;padding:0!important;overflow:hidden!important;align-items:stretch!important}
.sky-card-house-toggle{appearance:none;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.55rem;width:100%;min-height:42px;padding:.55rem .65rem;border:0;background:#fffdfa;color:#211d19;cursor:pointer;text-align:left}
.sky-card-house-toggle:hover,.sky-card-house-toggle:focus-visible{background:#f8f4ee;outline:none}
.sky-card-house-toggle[aria-expanded="true"]{border-bottom:1px solid rgba(31,27,24,.09)}
.sky-card-house-toggle-range{display:flex;align-items:center;gap:.24rem;min-width:0;overflow:visible;color:#5f5750;font:780 .57rem/1.15 system-ui,sans-serif;white-space:nowrap}
/* Reserve the same degree field for 0°00′ through 29°59′ in every cusp row. */
.sky-card-house-toggle-range-text{white-space:nowrap;flex:0 0 5.2ch;min-width:0;text-align:right;font-variant-numeric:tabular-nums}.sky-card-house-toggle-arrow{opacity:.62;margin:0 .02rem}
.sky-card-house-hit-count{display:grid;place-items:center;min-width:25px;height:25px;padding:0 5px;border-radius:999px;background:var(--accent);color:#fff;font:900 .65rem/1 system-ui,sans-serif;box-shadow:0 1px 3px rgba(31,27,24,.14)}
.sky-card-house-hit-count.is-zero{background:#ebe6df;color:#8b8178;box-shadow:none}
.sky-card-house-detail{display:grid;gap:.72rem;min-width:0;padding:.68rem .65rem .75rem;background:#fffdfa}
.sky-card-house-detail[hidden]{display:none!important}
.sky-card-house-span-list{display:grid;gap:.72rem;min-width:0}
.sky-card-house-span{display:grid;gap:.42rem;min-width:0;padding-top:.68rem;border-top:1px solid rgba(31,27,24,.09)}
.sky-card-house-span:first-of-type{padding-top:0;border-top:0}
.sky-card-house-span-heading{min-width:0;color:#554d46;font:850 .57rem/1.28 system-ui,sans-serif;display:flex;align-items:center;flex-wrap:wrap;column-gap:.65rem;row-gap:.25rem}
.sky-card-house-span-endpoint{display:inline-flex;align-items:center;gap:.25rem;white-space:nowrap}
.sky-card-house-span-arrow{flex:none;color:#756d65}
.sky-card-house-span-major-art,.sky-card-house-detail-row .sky-card-house-decan-art{display:grid!important;place-items:center!important;border:0!important;outline:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;overflow:visible!important}
.sky-card-house-span-major-art>.sky-card-house-art-native,.sky-card-house-detail-row .sky-card-house-decan-art>.sky-card-house-art-native{border:0!important;outline:0!important;border-radius:0!important;box-shadow:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;overflow:visible!important}
@media(max-width:520px){.sky-card-house-toggle{gap:.38rem;padding:.5rem .55rem}.sky-card-house-toggle-range{gap:.18rem;font-size:.54rem}}
`;
  document.head.appendChild(style);
}

function placeRulerDetail(root){
  const grid=root.querySelector('.sky-card-rulers-grid'),detail=root.querySelector('.sky-card-ruler-detail');if(!grid||!detail)return;
  const active=grid.querySelector('.sky-card-ruler.is-active');if(!active)return;
  if(detail.parentElement!==grid||detail.previousElementSibling!==active)active.insertAdjacentElement('afterend',detail);
  detail.classList.add('sky-card-ruler-detail-inline');
}
function progressiveCopy(name,meaning,glyphId,cardLabel){
  const copy=document.createElement('div');copy.className='sky-card-house-detail-copy';copy.dataset.cardHouseProgressiveGroup='true';
  if(cardLabel){const card=document.createElement('span');card.className='sky-card-house-detail-card-name';card.textContent=cardLabel;copy.appendChild(card)}
  const line=document.createElement('div');line.className='sky-card-house-detail-name-line';if(glyphId)line.appendChild(glyphHost(glyphId));
  const button=document.createElement('button');button.type='button';button.className='sky-card-house-progressive-name';button.dataset.cardHouseProgressiveName='true';button.setAttribute('aria-expanded','false');button.setAttribute('title','Reveal meaning');button.textContent=name;line.appendChild(button);copy.appendChild(line);
  const referent=document.createElement('span');referent.className='sky-card-house-progressive-referent';referent.dataset.cardHouseProgressiveReferent='true';referent.hidden=true;referent.textContent=meaning;copy.appendChild(referent);return copy;
}
function makeMajorRow({role,name:label,card,glyphId,meaning,cardLabel}){
  const row=document.createElement('div');row.className='sky-card-house-detail-row';row.dataset.cardHouseDetailRole=role.toLowerCase().replace(/\s+/g,'-');
  const roleLabel=document.createElement('span');roleLabel.className='sky-card-house-detail-role';roleLabel.textContent=role;
  const art=document.createElement('span');art.className='sky-card-house-span-major-art';art.title=card?cardName(card):label;
  if(card){const img=document.createElement('img');img.className='sky-card-house-art-native';img.src=thumb(card);img.alt='';img.loading='lazy';img.decoding='async';img.dataset.cardMedia='local-house-major-art';art.appendChild(img)}
  row.append(roleLabel,art,progressiveCopy(label,meaning,glyphId,cardLabel));return row;
}
function makeDecanRow(model,sign){
  const {decan,count:hits,faceLord:lord,cardLabel:label,card:cardData,placements}=model,signName=titleCase(sign);
  const row=document.createElement('div');row.className='sky-card-house-detail-row sky-card-house-detail-row-decan';row.dataset.cardHouseDetailRole='decan';
  const role=document.createElement('span');role.className='sky-card-house-detail-role';role.textContent='Decan';
  const art=document.createElement('span');art.className='sky-card-house-decan-art';
  if(cardData){const img=document.createElement('img');img.className='sky-card-house-art-native';img.src=thumb(cardData);img.alt='';img.loading='lazy';img.decoding='async';img.dataset.cardMedia='local-house-art';art.appendChild(img)}
  const copy=document.createElement('div');copy.className='sky-card-house-detail-copy';
  const card=document.createElement('span');card.className='sky-card-house-detail-card-name';card.textContent=label;copy.appendChild(card);
  const meta=document.createElement('span');meta.className='sky-card-house-decan-meta';if(decan>=0)meta.append(`${decan*10}–${decan*10+10}° `);meta.append(glyphHost(sign.toLowerCase(),'sky-card-house-detail-glyph'),' '+signName);if(decan>=0&&hits>1){const chip=document.createElement('span');chip.className='sky-configuration-count-chip';chip.textContent=`×${hits}`;meta.append(' ',chip)}copy.appendChild(meta);
  if(placements.length){
    const list=document.createElement('div');list.className='sky-card-house-decan-placements';list.setAttribute('aria-label','Placements hitting this decan');
    for(const p of placements){const item=document.createElement('div');item.className='sky-card-house-decan-placement';item.dataset.houseDecanPlacement=p.canonical;const name=document.createElement('span'),coordinate=document.createElement('span');name.className='sky-card-house-decan-placement-name';name.textContent=p.name;coordinate.className='sky-card-house-decan-placement-coordinate';coordinate.textContent=p.coordinate;item.append(glyphHost(p.glyphId),name,coordinate);list.appendChild(item)}
    copy.appendChild(list);
  }
  if(lord){
    const face=document.createElement('div');face.className='sky-card-house-face';face.dataset.cardHouseProgressiveGroup='true';
    const faceLine=document.createElement('div');faceLine.className='sky-card-house-face-line';
    const faceLabel=document.createElement('span');faceLabel.className='sky-card-house-face-label';faceLabel.textContent='Face lord:';faceLine.append(faceLabel,glyphHost(lord.toLowerCase(),'sky-card-house-detail-glyph'));
    const button=document.createElement('button');button.type='button';button.className='sky-card-house-progressive-name sky-card-house-face-name';button.dataset.cardHouseProgressiveName='true';button.setAttribute('aria-expanded','false');button.setAttribute('title','Reveal meaning');button.textContent=lord;faceLine.appendChild(button);face.appendChild(faceLine);
    const referent=document.createElement('span');referent.className='sky-card-house-progressive-referent';referent.dataset.cardHouseProgressiveReferent='true';referent.hidden=true;referent.textContent=model.faceMeaning;face.appendChild(referent);copy.appendChild(face);
  }
  row.append(role,art,copy);return row;
}
function makeSpan(leg){
  const {sign,ruler:governance,signDetail,decans:nodes}=leg,{name:ruler,role}=governance,signName=signDetail.name;
  const span=document.createElement('section');span.className='sky-card-house-span';span.dataset.houseSignSpan=sign;
  span.setAttribute('aria-label',`${leg.range}: ${ruler} ${role.toLowerCase()}, ${signName} sign${nodes.length?', and occupied decan cards':''}`);
  const heading=document.createElement('div');heading.className='sky-card-house-span-heading';if(Number.isFinite(leg.start)&&Number.isFinite(leg.end)){for(const [i,value] of [leg.start,leg.end].entries()){if(i){const arrow=document.createElement('span');arrow.textContent='→';arrow.className='sky-card-house-span-arrow';heading.append(arrow)}const name=SIGNS[Math.floor((Math.round(norm(value)*60)%(360*60))/(30*60))];const endpoint=document.createElement('span');endpoint.className='sky-card-house-span-endpoint';endpoint.append(formatDegree(value)+' ',glyphHost(name.toLowerCase(),'sky-card-house-detail-glyph'),' '+name);heading.append(endpoint)}}else heading.append(glyphHost(sign.toLowerCase(),'sky-card-house-detail-glyph'),' '+signName);span.appendChild(heading);
  const stack=document.createElement('div');stack.className='sky-card-house-detail-stack';
  stack.append(makeMajorRow(governance),makeMajorRow(signDetail));
  const decans=document.createElement('section');decans.className='sky-card-house-decans-zone';
  const decanHeading=document.createElement('span');decanHeading.className='sky-card-house-decans-heading';decanHeading.textContent='Decan Hits';decans.appendChild(decanHeading);
  if(nodes.length){const list=document.createElement('div');list.className='sky-card-house-decans-list';nodes.forEach(node=>list.appendChild(makeDecanRow(node,sign)));decans.appendChild(list)}
  else{const empty=document.createElement('span');empty.className='sky-card-house-no-placements';empty.textContent='No placements';decans.appendChild(empty)}
  stack.appendChild(decans);span.appendChild(stack);return span;
}
function validHouseNumber(value){const n=Number(value);return Number.isFinite(n)&&n>=1&&n<=12?Math.trunc(n):null}
function houseMedallion(house){
  const n=validHouseNumber(house);if(!n)return null;
  const canonical=window.RelphiHouseMedallion?.create?.(n,'',false);if(canonical)return canonical;
  const fallback=document.createElement('span');fallback.className='relphi-house-medallion';fallback.dataset.house=String(n);fallback.textContent=String(n);fallback.setAttribute('aria-label',ordinalHouse(n));return fallback;
}
function rangePart(value){const frag=document.createDocumentFragment(),text=document.createElement('span');text.className='sky-card-house-toggle-range-text';text.textContent=formatDegree(value);frag.append(text,glyphHost(SIGNS[signIndexAt(value)].toLowerCase(),'sky-card-house-toggle-glyph'));return frag}
function makeHouseToggle(house,cusps,total,fallbackSigns){
  const button=document.createElement('button');button.type='button';button.className='sky-card-house-toggle';button.dataset.cardHouseToggle=String(house);
  const marker=houseMedallion(house);
  const range=document.createElement('span');range.className='sky-card-house-toggle-range';
  let rangeLabel='';
  if(cusps){
    const start=cusps[house-1],end=cusps[house%12];range.append(rangePart(start));const arrow=document.createElement('span');arrow.className='sky-card-house-toggle-arrow';arrow.textContent='→';range.appendChild(arrow);range.append(rangePart(end));rangeLabel=`${formatLongitude(start)} to ${formatLongitude(end)}`;
  }else{
    fallbackSigns.forEach((sign,index)=>{if(index){const arrow=document.createElement('span');arrow.className='sky-card-house-toggle-arrow';arrow.textContent='→';range.appendChild(arrow)}const si=SIGNS.indexOf(sign);if(si>=0)range.appendChild(glyphHost(sign.toLowerCase(),'sky-card-house-toggle-glyph'))});rangeLabel=fallbackSigns.join(' to ');
  }
  range.setAttribute('aria-label',rangeLabel||`House ${house} zodiac span`);
  const count=document.createElement('span');count.className=`sky-card-house-hit-count${total===0?' is-zero':''}`;count.textContent=String(total);count.setAttribute('aria-label',`${total} hit${total===1?'':'s'} in House ${house}`);
  button.setAttribute('aria-label',`House ${house}, ${total} hit${total===1?'':'s'}. Open House details.`);if(marker)button.append(marker,range,count);else button.append(range,count);return button;
}
function makeHouseMeaning(model){
  const house=model.house;
  const group=document.createElement('div');group.className='sky-card-house-meaning';group.dataset.cardHouseProgressiveGroup='true';
  const button=document.createElement('button');button.type='button';button.className='sky-card-house-progressive-name sky-card-house-name';button.dataset.cardHouseProgressiveName='true';button.setAttribute('aria-expanded','false');button.setAttribute('title','Reveal what this House pertains to');button.textContent=ordinalHouse(house);group.appendChild(button);
  const referent=document.createElement('span');referent.className='sky-card-house-progressive-referent';referent.dataset.cardHouseProgressiveReferent='true';referent.hidden=true;referent.textContent=model.meaning;group.appendChild(referent);return group;
}
function tipSeen(){try{return localStorage.getItem(TIP_KEY)==='1'}catch(_){return false}}
function markTipSeen(){try{localStorage.setItem(TIP_KEY,'1')}catch(_){}document.querySelectorAll('[data-card-house-first-tip]').forEach(node=>node.remove())}
function ensureTip(detail){
  if(!detail)return;const existing=detail.querySelector(':scope > [data-card-house-first-tip]');if(tipSeen()){existing?.remove();return}if(existing)return;
  const tip=document.createElement('div');tip.className='sky-card-house-first-tip';tip.dataset.cardHouseFirstTip='true';
  const text=document.createElement('span');text.textContent='Tip: tap a name to reveal what it means.';
  const button=document.createElement('button');button.type='button';button.dataset.cardHouseTipDismiss='true';button.textContent='Got it';tip.append(text,button);detail.prepend(tip);
}
// A mounted view has one data snapshot. Collapsed rows have no detail DOM;
// visited details are detached (not destroyed) so disclosure state survives reopening.
function majorModel(role,name,card,glyphId,meaning){return{role,name,card,glyphId,meaning,cardLabel:card?cardName(card):''}}
function buildHouseModels(houses){
  const cusps=houses.map(h=>h.cusp);
  return houses.map(h=>{
    const house=h.house,legs=houseLegs(cusps,house).map((leg,index)=>{
      const sign=leg.sign,signName=titleCase(sign),ruler=signRuler(index===0?h.sign:sign);
      const decans=h.cards.filter(x=>x.count>0&&SIGNS[x.signIndex].toLowerCase()===sign).map(x=>{
        const lord=faceLord(sign,x.decan);
        return {decan:x.decan,count:x.count,card:x.card,cardLabel:window.RelphiSkyCardHitsDrawer.displayName(x.card),range:`${x.decan*10}–${x.decan*10+10}°`,faceLord:lord,faceMeaning:PLANET_MEANINGS[lord]||'',placements:x.placements.map(p=>({canonical:p.canonical,glyphId:p.item?.glyphId||({ascendant:'asc',descendant:'dsc',midheaven:'mc','imum-coeli':'ic',imumcoeli:'ic','medium-coeli':'mc',mediumcoeli:'mc'}[p.canonical])||p.canonical,name:p.body,coordinate:`${p.degree}°${String(p.minute).padStart(2,'0')}′`}))};
      });
      return {...leg,range:`${formatLongitude(leg.start)} to ${formatLongitude(leg.end)}`,ruler:majorModel(index===0?'House ruler':'Sign ruler',ruler,planetCard(ruler),ruler.toLowerCase(),PLANET_MEANINGS[ruler]||''),signDetail:majorModel('Sign',signName,signCard(sign),sign,SIGN_MEANINGS[signName]||''),decans};
    });
    return{house,range:`${formatLongitude(h.cusp)} to ${formatLongitude(cusps[house%12])}`,count:h.cards.reduce((n,x)=>n+x.count,0),meaning:HOUSE_MEANINGS[house]||'',legs};
  });
}
function makeHouseDetail(model){
  const detail=document.createElement('div');detail.className='sky-card-house-detail sky-card-house-span-list';
  detail.appendChild(makeHouseMeaning(model));model.legs.forEach(leg=>detail.appendChild(makeSpan(leg)));return detail;
}
function applyHouseDisclosure(root){
  const slot=root?.dataset.cardHitsStructureSlot,view=views.get(root);if(!slot||!view)return;
  for(const entry of view.rows){
    const expanded=openHouse[slot]===entry.model.house;
    if(entry.toggle.getAttribute('aria-expanded')!==String(expanded))entry.toggle.setAttribute('aria-expanded',String(expanded));
    if(expanded){
      if(!entry.detail)entry.detail=makeHouseDetail(entry.model);
      if(entry.detail.parentElement!==entry.row){entry.row.appendChild(entry.detail);ensureTip(entry.detail);hydrateHouseGlyphs(entry.detail)}
    }else if(entry.detail?.parentElement===entry.row)entry.detail.remove();
  }
}
function mountView(root,houses){
  if(!root)return;ensureStyles();placeRulerDetail(root);
  const container=root.querySelector(':scope > .sky-card-houses');
  if(!container||!houses.length)return;
  const models=buildHouseModels(houses),cusps=houses.map(h=>h.cusp),fragment=document.createDocumentFragment();
  const rows=models.map(model=>{
    const row=document.createElement('section');row.className='sky-card-house-row';row.dataset.houseNumber=String(model.house);row.dataset.houseRuler=model.legs[0]?.ruler.name||'';row.dataset.houseHitCount=String(model.count);row.dataset.rulerSpansEnhanced='true';
    const toggle=makeHouseToggle(model.house,cusps,model.count,[]);row.appendChild(toggle);fragment.appendChild(row);return{row,toggle,model,detail:null};
  });
  views.set(root,{models,rows});container.appendChild(fragment);hydrateHouseGlyphs(container);applyHouseDisclosure(root);
}
function houseSnapshot(root){return views.get(root)?.models||[]}
function toggleProgressive(button){
  const group=button?.closest?.('[data-card-house-progressive-group]');if(!group)return;
  const referent=group.querySelector(':scope > [data-card-house-progressive-referent]');if(!referent)return;
  const expanded=button.getAttribute('aria-expanded')==='true';button.setAttribute('aria-expanded',expanded?'false':'true');referent.hidden=expanded;markTipSeen();
}
window.RelphiSkyCardHitsInplace=Object.freeze({mountView,houseSnapshot});
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ensureStyles,{once:true}):ensureStyles();
document.addEventListener('click',event=>{
  const dismiss=event.target.closest?.('[data-card-house-tip-dismiss]');if(dismiss){event.preventDefault();event.stopPropagation();markTipSeen();return}
  const progressive=event.target.closest?.('[data-card-house-progressive-name]');if(progressive){event.preventDefault();event.stopPropagation();toggleProgressive(progressive);return}
  const houseButton=event.target.closest?.('[data-card-house-toggle]');
  if(houseButton){const root=houseButton.closest('.sky-card-hits-structure'),slot=root?.dataset.cardHitsStructureSlot||'',house=Number(houseButton.dataset.cardHouseToggle);if(slot&&house){openHouse[slot]=openHouse[slot]===house?null:house;applyHouseDisclosure(root)}return}
},false);
})();