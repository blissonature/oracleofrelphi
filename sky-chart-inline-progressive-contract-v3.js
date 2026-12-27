// Inline relationship progressive reveal v4: seven fixed-address chains with houses in the top row.
// placement -> sign -> house -> aspect -> placement -> sign -> house
// Base glyph/label reveals name; name reveals referent; clicking a lower level collapses to it.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiInlineProgressiveContractV4)return;
window.__relphiInlineProgressiveContractV4=true;
window.__relphiInlineProgressiveContractV3=true;
window.__relphiInlineProgressiveContractV2=true;
window.__relphiInlineProgressiveContractV1=true;

const SIGN_NAMES=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const SIGN_REFERENTS={Aries:'initiative, directness, courage, impulse, and beginning',Taurus:'embodiment, value, pleasure, endurance, and material continuity',Gemini:'language, exchange, curiosity, movement, and multiplicity',Cancer:'care, protection, memory, belonging, and attachment',Leo:'radiance, creativity, pride, loyalty, and recognition',Virgo:'discernment, service, refinement, repair, and usefulness',Libra:'relationship, balance, fairness, dialogue, and mutual recognition',Scorpio:'intensity, secrecy, survival, bonding, and emotional truth',Sagittarius:'meaning, faith, exploration, philosophy, and freedom',Capricorn:'structure, responsibility, endurance, mastery, and worldly form',Aquarius:'systems, reform, collective intelligence, detachment, and future orientation',Pisces:'surrender, imagination, compassion, permeability, and release'};
const PLACEMENT_REFERENTS={sun:'identity, vitality, and conscious purpose',moon:'feelings, instincts, memory, and emotional needs',mercury:'thought, perception, language, and communication',venus:'values, attraction, affection, pleasure, and relating',mars:'drive, assertion, desire, conflict, and action',jupiter:'growth, confidence, meaning, opportunity, and expansion',saturn:'structure, limits, responsibility, time, and commitment',uranus:'freedom, disruption, originality, awakening, and change',neptune:'imagination, sensitivity, surrender, ideals, and vision',pluto:'power, depth, compulsion, elimination, and transformation',chiron:'wounding, healing intelligence, and the capacity to guide healing',asc:'the way a person enters life and is immediately perceived',dsc:'the way a person meets partners and encounters the other',mc:'public direction, vocation, visibility, and the role a person grows toward',ic:'roots, home, private foundations, and inherited belonging','north-node':'growth through unfamiliar experience and developing capacity','south-node':'familiar patterns, inherited capacity, and the known path',lilith:'instinctive autonomy, refusal, exile, and uncompromised desire','part-of-fortune':'the meeting place of body, feeling, circumstance, and ease',vertex:'encounters that feel consequential or outside ordinary control'};
const HOUSE_NAMES=['','First House','Second House','Third House','Fourth House','Fifth House','Sixth House','Seventh House','Eighth House','Ninth House','Tenth House','Eleventh House','Twelfth House'];
const HOUSE_REFERENTS=['','self, embodiment, appearance, approach, and the immediate way life is entered','resources, possessions, money, personal values, and what is held as one’s own','communication, learning, siblings, neighbors, short journeys, and the local environment','home, roots, family, ancestry, privacy, and the foundations of life','creativity, pleasure, romance, children, play, and personal self-expression','work, service, routines, health practices, maintenance, and practical obligations','partnership, contracts, one-to-one relationship, and encounters with the other','shared resources, intimacy, debt, inheritance, vulnerability, and transformation','worldview, religion, philosophy, higher learning, long journeys, and the search for meaning','vocation, public standing, reputation, authority, achievement, and visible responsibility','friends, networks, groups, alliances, hopes, and participation in a larger collective','retreat, hidden processes, solitude, confinement, surrender, spirituality, and closure'];
const HOUSE_SUFFIX={1:'ˢᵗ',2:'ⁿᵈ',3:'ʳᵈ'};
const ASPECT_NAMES={conjunction:'Conjunction','semi-sextile':'Semi-Sextile',octile:'Octile',sextile:'Sextile',quintile:'Quintile',square:'Square',trine:'Trine','tri-octile':'Tri-Octile','bi-quintile':'Bi-Quintile',quincunx:'Quincunx',opposition:'Opposition'};
const ASPECT_REFERENTS={conjunction:'the two functions operate together','semi-sextile':'neighboring functions accommodate one another',octile:'focused friction and adjustment',sextile:'a cooperative opening activated through participation',quintile:'creative pattern-making and specialized skill',square:'activating pressure and development',trine:'low-resistance exchange','tri-octile':'accumulated friction and redirection','bi-quintile':'refined creative pattern-making',quincunx:'continuing adjustment and translation',opposition:'awareness through polarity, contrast, and exchange'};
const GLYPH_FIELDS=[['left-placement','.sky-foundation-relationship-glyph--left'],['left-sign','.sky-foundation-relationship-placement--left .sky-foundation-relationship-sign'],['aspect','.sky-foundation-relationship-glyph--aspect'],['right-placement','.sky-foundation-relationship-glyph--right'],['right-sign','.sky-foundation-relationship-placement--right .sky-foundation-relationship-sign']];
let observer=null,observedList=null;
let fastPointerTarget=null,fastPointerAt=0;

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
function placementName(id){const entry=window.RelphiGlyphRegistry?.get?.(id)||window.RelphiGlyphRegistry?.resolve?.(id);return entry?.name||String(id||'').replace(/-/g,' ')}
function houseNumber(row,side){const n=Number(row.dataset[side==='left'?'leftHouse':'rightHouse']);return Number.isFinite(n)&&n>=1&&n<=12?n:0}
function ordinalHouseName(n){return n?`${n}${HOUSE_SUFFIX[n]||'ᵗʰ'} House`:'House'}
function sideSky(row,side){const explicit=String(row.dataset[side==='left'?'leftSky':'rightSky']||'').toUpperCase();if(explicit==='A'||explicit==='B')return explicit;const mode=String(row.dataset.relationshipMode||'A-B').toUpperCase();if(mode==='A-A')return'A';if(mode==='B-B')return'B';return side==='left'?'A':'B'}
function infoFor(row,field){
  const side=field.startsWith('left-')?'left':field.startsWith('right-')?'right':'';
  const sky=side?sideSky(row,side):'',tone=sky?sky.toLowerCase():'aspect';
  if(field==='left-placement'||field==='right-placement'){const id=String(row.dataset[side==='left'?'leftPlacement':'rightPlacement']||'');return{name:`Sky ${sky}'s ${placementName(id)}${window.RelphiSkyRetrograde?.forPlacement?.(sky,id)?' Rx':''}`,referent:PLACEMENT_REFERENTS[id]||`a calculated placement in Sky ${sky}`,tone}}
  if(field==='left-sign'||field==='right-sign'){const name=SIGN_NAMES[Number(row.dataset[side==='left'?'leftSign':'rightSign'])]||'Sign';return{name,referent:SIGN_REFERENTS[name]||`the zodiacal mode containing the Sky ${sky} placement`,tone}}
  if(field==='left-house'||field==='right-house'){const n=houseNumber(row,side);return{name:ordinalHouseName(n),referent:HOUSE_REFERENTS[n]||`the house occupied by the Sky ${sky} placement`,tone}}
  const id=String(row.dataset.aspect||'');return{name:ASPECT_NAMES[id]||id,referent:ASPECT_REFERENTS[id]||'a measured relationship between the two placements',tone:'aspect'};
}
function tokenMarkup(row,field){const info=infoFor(row,field);return `<span class="inline-rel-progressive-token" data-inline-progressive-token="${field}" data-inline-progressive-stage="0" data-tone="${info.tone}" hidden><span class="inline-rel-progressive-level inline-rel-progressive-name" data-inline-progressive-level="name">${esc(info.name)}</span><span class="inline-rel-progressive-level inline-rel-progressive-referent" data-inline-progressive-level="referent" hidden>${esc(info.referent)}</span></span>`}
function stripMarkup(row){if(row.dataset.learnRelationship==='true')return `<div class="inline-rel-progressive-strip" aria-label="Progressive symbolic reveal"><div class="inline-rel-progressive-side inline-rel-progressive-side-a">${tokenMarkup(row,'left-sign')}${tokenMarkup(row,'left-house')}</div>${tokenMarkup(row,'aspect')}<div class="inline-rel-progressive-side inline-rel-progressive-side-b">${tokenMarkup(row,'right-sign')}${tokenMarkup(row,'right-house')}</div></div>`;return `<div class="inline-rel-progressive-strip" aria-label="Progressive symbolic reveal"><div class="inline-rel-progressive-side inline-rel-progressive-side-a">${tokenMarkup(row,'left-placement')}${tokenMarkup(row,'left-sign')}${tokenMarkup(row,'left-house')}</div>${tokenMarkup(row,'aspect')}<div class="inline-rel-progressive-side inline-rel-progressive-side-b">${tokenMarkup(row,'right-placement')}${tokenMarkup(row,'right-sign')}${tokenMarkup(row,'right-house')}</div></div>`}
function coordinateText(small){const stored=String(small?.dataset?.relationshipCoordinate||'').trim();if(stored)return stored;const match=String(small?.textContent||'').match(/\d{1,2}°\d{2}′/);return match?.[0]||String(small?.textContent||'').split('·')[0].trim()}
function decorateTopHouseTrigger(row,side){
  const group=row.querySelector(`.sky-foundation-relationship-placement--${side}`),small=group?.querySelector('.sky-foundation-relationship-copy small'),house=houseNumber(row,side);if(!small||!house)return;
  const field=`${side}-house`,coordinate=coordinateText(small),helper=window.RelphiHouseMedallion;
  if(helper?.decorateCoordinate){helper.decorateCoordinate(small,coordinate,house,field,true);return}
  small.dataset.relationshipCoordinate=coordinate;small.replaceChildren(document.createTextNode(coordinate));
  const trigger=document.createElement('span');trigger.className='relphi-house-medallion';trigger.dataset.house=String(house);trigger.dataset.inlineProgressiveGlyph=field;trigger.setAttribute('aria-label',HOUSE_NAMES[house]);trigger.setAttribute('title',`Reveal ${ordinalHouseName(house)}`);trigger.textContent=String(house);small.appendChild(trigger);
}
function ensureStrip(row){
  if(!row?.classList.contains('is-inline-expanded'))return null;
  const detail=row.querySelector(':scope>.inline-rel-detail');if(!detail)return null;
  detail.querySelector(':scope>.inline-rel-top-reveal')?.remove();
  detail.querySelector(':scope>.inline-rel-house-context')?.remove();
  let strip=detail.querySelector(':scope>.inline-rel-progressive-strip');if(!strip){detail.insertAdjacentHTML('afterbegin',stripMarkup(row));strip=detail.querySelector(':scope>.inline-rel-progressive-strip')}
  GLYPH_FIELDS.forEach(([field,selector])=>{const glyph=row.querySelector(selector);if(!glyph)return;glyph.dataset.inlineProgressiveGlyph=row.dataset.learnRelationship==='true'&&field.endsWith('-placement')?field.replace('-placement','-sign'):field;glyph.setAttribute('title','Reveal name')});
  decorateTopHouseTrigger(row,'left');decorateTopHouseTrigger(row,'right');return strip;
}
function tokenFor(row,field){return ensureStrip(row)?.querySelector(`[data-inline-progressive-token="${field}"]`)||null}
function setStage(token,stage){if(!token)return;const next=Math.max(0,Math.min(2,Number(stage)||0)),name=token.querySelector('[data-inline-progressive-level="name"]'),referent=token.querySelector('[data-inline-progressive-level="referent"]');token.dataset.inlineProgressiveStage=String(next);token.hidden=next===0;if(name)name.hidden=next===0;if(referent)referent.hidden=next<2}
function baseActivate(row,field){const token=tokenFor(row,field);if(!token)return;const stage=Number(token.dataset.inlineProgressiveStage||0);setStage(token,stage===0?1:0)}
function tokenActivate(token){const stage=Number(token?.dataset.inlineProgressiveStage||0);if(stage===1)setStage(token,2);else if(stage===2)setStage(token,1)}
function levelActivate(levelNode){const token=levelNode.closest('[data-inline-progressive-token]');if(!token)return;const stage=Number(token.dataset.inlineProgressiveStage||0),level=levelNode.dataset.inlineProgressiveLevel;if(level==='name'){if(stage===1)setStage(token,2);else if(stage===2)setStage(token,1)}else if(level==='referent'&&stage===2)setStage(token,1)}
function expandedRowFor(target){return target?.closest?.('.sky-foundation-relationship-row.is-inline-expanded')||null}
function fieldFromBase(target,row){const direct=target.closest?.('[data-inline-progressive-glyph]');if(direct?.dataset.inlineProgressiveGlyph)return direct.dataset.inlineProgressiveGlyph;for(const [field,selector] of GLYPH_FIELDS){const glyph=target.closest?.(selector);if(glyph&&row.contains(glyph))return field}return''}
function ownRevealEvent(event){
  const row=expandedRowFor(event.target);if(!row)return false;ensureStrip(row);
  const level=event.target.closest?.('[data-inline-progressive-level]');
  if(level){event.preventDefault();event.stopImmediatePropagation();levelActivate(level);return true}
  const token=event.target.closest?.('[data-inline-progressive-token]');
  if(token&&row.contains(token)){event.preventDefault();event.stopImmediatePropagation();tokenActivate(token);return true}
  const field=fieldFromBase(event.target,row);
  if(field){event.preventDefault();event.stopImmediatePropagation();baseActivate(row,field);return true}
  return false;
}
function handlePointerUp(event){
  if(event.pointerType!=='touch'&&event.pointerType!=='pen')return;
  if(!ownRevealEvent(event))return;
  fastPointerTarget=event.target;
  fastPointerAt=performance.now();
}
function handleClick(event){
  if(fastPointerTarget&&performance.now()-fastPointerAt<800){
    const same=event.target===fastPointerTarget||fastPointerTarget.contains?.(event.target)||event.target.contains?.(fastPointerTarget);
    if(same){event.preventDefault();event.stopImmediatePropagation();fastPointerTarget=null;return}
  }
  // Progressive reveal owns only its explicit glyph/name/referent targets.
  // Blank space belongs to the relationship row controller so it can collapse the tile.
  ownRevealEvent(event);
}
function handleKey(event){if(event.key!=='Enter'&&event.key!==' ')return;ownRevealEvent(event)}
function installStyles(){
  if(document.getElementById('skyInlineProgressiveContractV4Styles'))return;document.getElementById('skyInlineProgressiveContractV3Styles')?.remove();document.getElementById('skyInlineProgressiveContractV2Styles')?.remove();document.getElementById('skyInlineProgressiveContractStyles')?.remove();
  const style=document.createElement('style');style.id='skyInlineProgressiveContractV4Styles';style.textContent=`
    .sky-foundation-relationship-row.is-inline-expanded [data-inline-progressive-glyph]{cursor:pointer;border-radius:6px;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    .sky-foundation-relationship-row.is-inline-expanded [data-inline-progressive-glyph]:hover{background:rgba(45,39,34,.055)}
    .inline-rel-progressive-strip{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) minmax(86px,.72fr) minmax(0,1fr) auto;align-items:start;gap:5px;min-width:0}
    .inline-rel-progressive-side-a{grid-column:1;grid-row:1}.inline-rel-progressive-side-b{grid-column:3;grid-row:1}
    .inline-rel-progressive-strip>.inline-rel-tile-copy{grid-column:4;grid-row:1;justify-self:end;align-self:start}
    .inline-rel-progressive-side{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:5px;min-width:0}
    .inline-rel-progressive-side>[data-inline-progressive-token$="-placement"]{grid-column:1}.inline-rel-progressive-side>[data-inline-progressive-token$="-sign"]{grid-column:2}.inline-rel-progressive-side>[data-inline-progressive-token$="-house"]{grid-column:3}
    .inline-rel-progressive-strip>[data-inline-progressive-token="aspect"]{grid-column:2;grid-row:1}
    .inline-rel-progressive-token{grid-row:1;display:grid;justify-items:center;gap:4px;min-width:0;box-sizing:border-box;padding:4px 5px;border-radius:7px;background:rgba(45,39,34,.04);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    .inline-rel-progressive-token[data-tone="a"]{border-top:2px solid #c9211e}.inline-rel-progressive-token[data-tone="b"]{border-top:2px solid #2462d0}.inline-rel-progressive-token[data-tone="aspect"]{border-top:2px solid var(--relationship-stripe,#777)}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-strip{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:9px}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-side{display:flex;flex-direction:column;gap:7px}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-side-a{grid-column:1;grid-row:1}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-side-b{grid-column:2;grid-row:1}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-strip>[data-inline-progressive-token="aspect"]{grid-column:1/3;grid-row:2;width:100%;justify-self:stretch}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-strip>.inline-rel-tile-copy{grid-column:3;grid-row:2}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-token{width:100%;box-sizing:border-box;padding:7px;justify-items:start}
    .sky-foundation-relationship-row[data-learn-relationship="true"] .inline-rel-progressive-level{text-align:left;font-size:.72rem;line-height:1.45}
    .inline-rel-progressive-token[hidden],.inline-rel-progressive-level[hidden]{display:none!important}
    .inline-rel-progressive-level{display:inline-block;max-width:100%;padding:0;border:0;background:transparent;color:#352f2a;cursor:pointer;font-family:system-ui,sans-serif;text-align:center;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    .inline-rel-progressive-name{font-size:.6rem;font-weight:900;line-height:1.15;overflow-wrap:anywhere;word-break:normal;hyphens:none}.inline-rel-progressive-referent{font-size:.55rem;font-weight:680;line-height:1.28;color:#625a53;white-space:normal;overflow-wrap:anywhere;word-break:normal;hyphens:none}
    @container relphi-relationships (max-width: 560px){
      .sky-foundation-relationship-row:not([data-learn-relationship="true"]) .inline-rel-progressive-strip{grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr);grid-template-rows:auto auto auto;gap:6px}
      .sky-foundation-relationship-row:not([data-learn-relationship="true"]) .inline-rel-progressive-side-a{grid-column:1/-1;grid-row:1}
      .sky-foundation-relationship-row:not([data-learn-relationship="true"]) .inline-rel-progressive-strip>[data-inline-progressive-token="aspect"]{grid-column:2;grid-row:2;justify-self:center;width:100%}
      .sky-foundation-relationship-row:not([data-learn-relationship="true"]) .inline-rel-progressive-side-b{grid-column:1/-1;grid-row:3}
      .sky-foundation-relationship-row:not([data-learn-relationship="true"]) .inline-rel-progressive-strip>.inline-rel-tile-copy{grid-column:3;grid-row:2}
      .inline-rel-progressive-side{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;width:100%}
      .inline-rel-progressive-token{padding:4px 6px}
      .inline-rel-progressive-name{font-size:.58rem}.inline-rel-progressive-referent{font-size:.54rem}
    }
  `;document.head.appendChild(style);
}
function decorateExisting(){document.querySelectorAll('.sky-foundation-relationship-row.is-inline-expanded').forEach(ensureStrip)}
function ensureObserver(){const list=document.getElementById('skyFoundationRelationshipList');if(!list||list===observedList)return;observer?.disconnect();observedList=list;observer=new MutationObserver(decorateExisting);observer.observe(list,{childList:true,subtree:true})}
function reconcile(){installStyles();ensureObserver();requestAnimationFrame(decorateExisting)}
function start(){reconcile();['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready'].forEach(name=>window.addEventListener(name,reconcile))}
// Reveal ownership is installed before the inline row-toggle renderer. Touch/pen use pointer-up;
// the browser's later synthesized click is suppressed so a tap advances exactly one stage.
document.addEventListener('pointerup',handlePointerUp,true);document.addEventListener('click',handleClick,true);document.addEventListener('keydown',handleKey,true);
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();