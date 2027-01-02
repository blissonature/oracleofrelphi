// Resolve exact-preview routes and the last Sky Chart working mode before first paint.
(function(){
'use strict';

const params=new URLSearchParams(location.search);
const previewRef=String(params.get('ref')||'').trim();
const previewPath=/(^|\/)sky-chart-preview\/sky-chart\.html$/.test(location.pathname);
const exactPreview=/^[0-9a-f]{40}$/i.test(previewRef);
const tarotPreviewRequested=previewPath&&exactPreview&&params.get('view')==='tarot';
let tarotPreviewHtmlPromise=null;
let tarotPreviewOpening=false;
function previewAssetBase(){
  return `https://cdn.jsdelivr.net/gh/blissonature/oracleofrelphi@${previewRef}/`;
}
function loadExactTarotHtml(){
  if(tarotPreviewHtmlPromise)return tarotPreviewHtmlPromise;
  tarotPreviewHtmlPromise=fetch(previewAssetBase()+'tarot.html',{cache:'force-cache'}).then(response=>{
    if(!response.ok)throw new Error(`Exact Tarot Ledger revision returned ${response.status}.`);
    return response.text();
  });
  return tarotPreviewHtmlPromise;
}
function injectPreviewBase(html){
  const base='<base href="'+previewAssetBase()+'">';
  return /<head[^>]*>/i.test(html)?html.replace(/<head([^>]*)>/i,'<head$1>'+base):base+html;
}
function showTarotPreviewFailure(error){
  tarotPreviewOpening=false;
  window.__relphiTarotPreviewPending=false;
  const message=String(error?.message||error||'Unknown preview error');
  document.open();
  document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarot Ledger preview unavailable</title></head><body><main style="max-width:42rem;margin:12vh auto;padding:1.25rem;font:16px/1.45 system-ui,sans-serif"><h1>Tarot Ledger preview could not open.</h1><p></p></main></body></html>`);
  document.close();
  const note=document.querySelector('main p');
  if(note)note.textContent=message;
}
function replaceWithExactTarot(html){
  // One real navigation, one document replacement, and one route identity.
  window.__relphiTarotPreviewPending=false;
  window.__relphiTarotPreviewDocument=true;
  document.open();
  document.write(injectPreviewBase(html));
  document.close();
}
function openExactTarotPreview(){
  if(tarotPreviewOpening)return;
  tarotPreviewOpening=true;
  window.__relphiTarotPreviewPending=true;
  loadExactTarotHtml().then(replaceWithExactTarot).catch(showTarotPreviewFailure);
}

// A directly opened exact Tarot preview has no live Sky Chart to preserve.
if(tarotPreviewRequested){
  openExactTarotPreview();
  return;
}

if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyStartupModeV1)return;
window.__relphiSkyStartupModeV1=true;

// A Book link requests a one-time import into this tab's working sky;
 // it never changes another tab's chart or the shared library.
const requestedIndex=params.get('connectorSky'),requestedPlacement=params.get('focusPlacement');
const connectorRequest=requestedIndex!==null&&/^\d+$/.test(requestedIndex)&&(!requestedPlacement||requestedPlacement.length<=80)?Object.freeze({index:Number(requestedIndex),placement:requestedPlacement||null}):null;
let pendingConnectorFocus=null;
function connectorLoaded(){if(!connectorRequest)return;pendingConnectorFocus=connectorRequest.placement;const url=new URL(location.href);url.searchParams.delete('connectorSky');url.searchParams.delete('focusPlacement');history.replaceState(history.state,'',url.href);}
function takeConnectorFocus(){const value=pendingConnectorFocus;pendingConnectorFocus=null;return value;}
const MODE_KEY='relphiSkyChartLastModeV1';
const SKY_B_KEY='relphiSkyChartB';
const html=document.documentElement;
const BASE_SKY_NAMES=new Set(['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','asc','ascendant','rising','ac','mc','midheaven','mediumcoeli']);
const baseSkyName=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');

function rawGet(key){
  try{return window.RelphiSkyWorkingStorage.getItem(key)}catch(_){return null}
}
function readMode(){
  const stored=rawGet(MODE_KEY);
  if(stored==='comparison')return 'comparison';
  if(stored==='learn'||stored==='single')return stored;
  // First-time visitors enter the zodiac lesson; an existing sky opens Discover.
  return rawGet('relphiSkyChartA')?'single':'learn';
}
// Single owner for the Learn-only geometric sky; never writes the working/natal sky.
let learnGeometry=null,learnGeometryError='',learnRelationshipMode='signs';
const LEARN_OBLIQUITY=23.4393,LEARN_LATITUDE_LIMIT=66.5,LEARN_PRECISION=0.01;
function buildLearnGeometry(input){
  const engine=window.RelphiHouseSystems;
  const angles=engine.anglesFromSidereal(input);
  const result=engine.calculateCusps({...input,...angles});
  return Object.freeze({...input,...angles,cusps:Object.freeze(result.cusps),note:result.note});
}
function readLearnGeometry(){
  if(!learnGeometry){
    const input={system:'whole-sign',latitude:40,siderealDegrees:270,obliquityDegrees:LEARN_OBLIQUITY};
    learnGeometry=buildLearnGeometry(input);
  }
  return learnGeometry;
}
function readLearnRelationshipMode(){return learnRelationshipMode}
function setLearnRelationshipMode(mode){
  if(!['signs','angles'].includes(mode)||mode===learnRelationshipMode)return false;
  learnRelationshipMode=mode;
  window.dispatchEvent(new CustomEvent('relphi:sky-learn-relationship-mode-changed',{detail:{mode}}));
  window.dispatchEvent(new CustomEvent('relphi:sky-learn-ascendant-changed',{detail:{sign:readLearnAscendant(),geometry:readLearnGeometry()}}));
  return true;
}
function readLearnAngleRecords(){
  const model=readLearnGeometry(),registry=window.RelphiGlyphRegistry;
  const opposite=value=>(value+180)%360;
  return [['asc','Ascendant',model.ascendant],['dsc','Descendant',opposite(model.ascendant)],['mc','m.c.',model.midheaven],['ic','i.c.',opposite(model.midheaven)]].map(([id,name,value])=>{
    const entry=registry?.get?.(id)||registry?.resolve?.(id)||{id,name};
    return {id,name,entry:{...entry,name},value,sign:Math.floor(value/30)%12,house:readLearnHouse(value),sky:'A'};
  });
}
function readLearnAngleRelationships(){
  const model=window.RelphiHarmonicOrb;if(!model)return [];
  const points=readLearnAngleRecords(),relations=[];
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const left=points[i],right={...points[j],sky:'B'},difference=Math.abs(left.value-right.value),distance=Math.min(difference,360-difference);
    for(const aspect of model.aspects){const relation=model.candidate(left,right,aspect,distance,model.maxWindow);if(relation)relations.push({...relation,learn:true,bySignOnly:false})}
  }
  return relations;
}
function readLearnAscendant(){return Math.floor((readLearnGeometry().ascendant+1e-8)%360/30)}
function readLearnHouse(longitude){return window.RelphiSkyHouseIntegrity.houseFor(longitude,readLearnGeometry().cusps)}
function setLearnGeometry(patch){
  try{
    const prior=readLearnGeometry(),input={system:patch.system??prior.system,latitude:patch.latitude??prior.latitude,siderealDegrees:prior.siderealDegrees,obliquityDegrees:prior.obliquityDegrees};
    if(!Number.isFinite(input.latitude)||Math.abs(input.latitude)>LEARN_LATITUDE_LIMIT)throw new Error('Choose a latitude from '+LEARN_LATITUDE_LIMIT+'° S to '+LEARN_LATITUDE_LIMIT+'° N.');
    if(patch.angle)input.siderealDegrees=window.RelphiHouseSystems.siderealForAngle({...input,angle:patch.angle,longitude:patch.longitude});
    const next=buildLearnGeometry(input);
    learnGeometryError='';
    if(next.system===prior.system&&next.latitude===prior.latitude&&Math.abs(next.siderealDegrees-prior.siderealDegrees)<1e-7)return false;
    learnGeometry=next;html.dataset.skyLearnAscendant=String(readLearnAscendant());
    window.dispatchEvent(new CustomEvent('relphi:sky-learn-ascendant-changed',{detail:{sign:readLearnAscendant(),geometry:next}}));
    return true;
  }catch(error){learnGeometryError=String(error.message||error);return false}
}
function setLearnAscendant(value){const n=Number(value);if(!Number.isInteger(n)||n<0||n>11)return false;return setLearnGeometry({angle:'ascendant',longitude:n*30+0.5})}
function writeMode(mode){
  const next=mode==='learn'?'learn':mode==='comparison'?'comparison':'single';
  try{if(rawGet(MODE_KEY)!==next)window.RelphiSkyWorkingStorage.setItem(MODE_KEY,next)}catch(_){}
  syncRoot();
  return next;
}
function hasStoredSkyA(){return hasStoredSky('relphiSkyChartA')}
function usesSignAspects(){return readMode()==='learn'||(!hasStoredSkyA()&&!(compareMode()&&hasStoredSkyB()))}
function hasStoredSkyB(){return hasStoredSky(SKY_B_KEY)}
// Cache only a derived result keyed by the exact authoritative storage string.
const storedPresence=new Map();
function hasStoredSky(key){
  const raw=rawGet(key);
  const prior=storedPresence.get(key);
  if(prior?.raw===raw)return prior.present;
  const present=validStoredSky(raw);
  storedPresence.set(key,{raw,present});
  return present;
}
function validStoredSky(raw){
  if(!raw)return false;
  try{
    const value=JSON.parse(raw);
    if(!value||typeof value!=='object')return false;
    const source=[value.placements,value.positions,value.points,value.bodies]
      .find(candidate=>candidate&&typeof candidate==='object'&&!Array.isArray(candidate))||value;
    return Object.entries(source).some(([key,item])=>{
      if(!item||typeof item!=='object'||Array.isArray(item))return false;
      const id=baseSkyName(item.name||item.label||item.body||item.planet||item.point||item.id||item.glyphId||key);
      if(!BASE_SKY_NAMES.has(id))return false;
      return Number.isFinite(Number(item.longitude))||
        !!String(item.sign||item.zodiac||'').trim()||
        (item.degree!==''&&item.degree!=null&&Number.isFinite(Number(item.degree)));
    });
  }catch(_){return false}
}
function syncRoot(){
  let changed=false,mode=readMode();
  if(html.dataset.skyLastMode!==mode){
    html.dataset.skyLastMode=mode;
    changed=true;
  }
  const present=mode==='comparison'?'true':'false';
  if(html.dataset.skyBPresent!==present){
    html.dataset.skyBPresent=present;
    changed=true;
  }
  return changed;
}
function visibleEditor(slot){
  const editor=document.querySelector(`.sky-where-when-editor[data-slot="${slot}"]`);
  if(!editor||!editor.isConnected)return false;
  const mount=editor.closest('[data-ww-editor-mount]');
  return !mount?.hidden;
}
function recoverTransientState(options={}){
  let changed=false;
  const transaction=window.RelphiSkyWhereWhenTransaction;
  const activeSlots=typeof transaction?.slots==='function'?transaction.slots():[];
  if(html.dataset.skyBEditing==='true'&&!hasStoredSkyB()&&!activeSlots.includes('B')&&!visibleEditor('B')){
    delete html.dataset.skyBEditing;
    changed=true;
  }
  if(html.dataset.skyWhereWhenEditing==='true'&&!activeSlots.length&&!visibleEditor('A')&&!visibleEditor('B')){
    html.dataset.skyWhereWhenEditing='false';
    html.dataset.skyWhereWhenEditingSlots='';
    changed=true;
  }
  changed=syncRoot()||changed;
  if(changed||options.repair===true){
    window.dispatchEvent(new CustomEvent('relphi:sky-session-recovered',{detail:{changed,repair:options.repair===true}}));
  }
  return changed;
}
function previewTarotHref(cardId){
  const url=new URL(location.href);
  url.search='';
  url.hash='';
  url.searchParams.set('ref',previewRef);
  url.searchParams.set('view','tarot');
  url.searchParams.set('card',String(cardId||'').trim());
  return url.toString();
}
function rewritePreviewTarotLinks(root){
  if(!previewPath||!exactPreview)return;
  const links=[];
  if(root?.matches?.('[data-inline-ledger]'))links.push(root);
  root?.querySelectorAll?.('[data-inline-ledger]')?.forEach(link=>links.push(link));
  links.forEach(link=>{
    const cardId=String(link.dataset.inlineLedger||'').trim();
    if(!cardId)return;
    link.href=previewTarotHref(cardId);
  });
}

// Stored Sky B data is not itself permission to enter comparison mode; Learn keeps both working skies intact.
function read(key){
  if(key===SKY_B_KEY&&readMode()!=='comparison')return null;
  return rawGet(key);
}
function compareMode(){return readMode()==='comparison'}
// Mode permits the B builder; only committed placements permit comparison identities.
function hasComparisonSky(){return compareMode()&&hasStoredSkyB()}
function slotLabel(slot){return hasComparisonSky()?'Sky '+slot:'Sky'}
function scopeTitle(title){return hasComparisonSky()?title:'Intrasky'}
function placementPrefix(slot,possessive=false){return hasComparisonSky()?'Sky '+slot+(possessive?"'s ":' '):''}
window.RelphiSkyStartupMode=Object.freeze({compareMode,hasComparisonSky,slotLabel,scopeTitle,placementPrefix,connectorRequest,connectorLoaded,takeConnectorFocus,read,readMode,usesSignAspects,writeMode,syncRoot,hasStoredSkyA,hasStoredSkyB,recoverTransientState,readLearnAscendant,setLearnAscendant,readLearnGeometry,readLearnHouse,setLearnGeometry,readLearnRelationshipMode,setLearnRelationshipMode,readLearnAngleRecords,readLearnAngleRelationships,learnLatitudeLimit:LEARN_LATITUDE_LIMIT,learnPrecision:LEARN_PRECISION,readLearnError:()=>learnGeometryError});

// Fail closed into the ordinary single-sky view before the body can paint.
syncRoot();

if(previewPath&&exactPreview)document.addEventListener('DOMContentLoaded',()=>rewritePreviewTarotLinks(document),{once:true});

// Use actual document navigation so browser Back restores the originating Sky Chart.
document.addEventListener('click',event=>{
  if(!previewPath||!exactPreview)return;
  const link=event.target?.closest?.('[data-inline-ledger]');
  if(!link)return;
  const cardId=String(link.dataset.inlineLedger||'').trim();
  if(!cardId)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const next=previewTarotHref(cardId);
  location.assign(next);
},true);

document.addEventListener('click',event=>{
  const target=event.target?.closest?.('[data-add-sky-b],[data-remove-sky-b]');
  if(!target)return;
  if(target.matches('[data-add-sky-b]')){
    if(!hasStoredSkyA()){event.preventDefault();event.stopImmediatePropagation();return;}
    writeMode('comparison');
  }
  if(target.matches('[data-remove-sky-b]'))writeMode('single');
  syncRoot();
},true);

window.addEventListener('storage',event=>{
  if(event.storageArea&&event.storageArea!==localStorage)return;
  if(event.key==='relphiSkyChartA'||event.key===SKY_B_KEY||event.key===MODE_KEY)syncRoot();
});
window.addEventListener('pageshow',event=>{
  // Ordinary tab switching must be inert. Repair only a real BFCache/discard restore.
  if(!event.persisted&&!document.wasDiscarded)return;
  requestAnimationFrame(()=>requestAnimationFrame(()=>recoverTransientState({repair:true})));
});

})();
