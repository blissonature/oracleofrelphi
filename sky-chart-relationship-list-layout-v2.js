// Relationship-list presentation v35: structure rows immediately, render canonical glyphs only
// when rows enter the visible viewport. Endpoint colors follow each row's explicit sky ownership.
// Dynamic SVG glyph templates are fitted in a connected offscreen host before they are cached.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyRelationshipListLayoutV35)return;
window.__relphiSkyRelationshipListLayoutV35=true;
window.__relphiSkyRelationshipListLayoutV34=true;
window.__relphiSkyRelationshipListLayoutV33=true;
window.__relphiSkyRelationshipListLayoutV32=true;
window.__relphiSkyRelationshipListLayoutV30=true;
const NS='http://www.w3.org/2000/svg',OWNER='relationship-layout-v35',STYLE_ID='skyRelationshipListLayoutV35',VIEWBOX='-32 -32 64 64',RADIUS=19,SIZE=38;
const SIGNS=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'],SIGN_NAMES=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const COLORS={A:'#c9211e',B:'#2462d0'},ASPECT_COLORS={conjunction:'#e53935','semi-sextile':'#7c9b49',octile:'#b86d43',sextile:'#d3b727',quintile:'#8b6cc2',square:'#d6534d',trine:'#4e9e69','tri-octile':'#9f5944','bi-quintile':'#7655aa',quincunx:'#4b8e88',opposition:'#5961c8'};
const templates=new Map();let templateLab=null,list=null,listObserver=null,viewportObserver=null,queued=false,observerPageMode=null;
function textEditing(){return document.documentElement.dataset.skyTextEditing==='true'}
function pageScrollMode(){return window.matchMedia?.('(max-width:620px)').matches===true}
function style(){if(document.getElementById(STYLE_ID))return;document.querySelectorAll('[id^="skyRelationshipListLayoutV"]').forEach(n=>n.remove());const s=document.createElement('style');s.id=STYLE_ID;s.textContent=`.sky-foundation-relationship-row{--relationship-stripe:var(--aspect-color,#777);position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-areas:"left aspect right" "left orb right";grid-template-rows:${SIZE}px 18px;align-items:center;column-gap:4px;row-gap:0;min-height:64px;padding:4px 8px 3px 12px;overflow:hidden;contain:layout style}.sky-foundation-relationship-row::before{content:"";position:absolute;inset:0 auto 0 0;width:5px;background:var(--relationship-stripe)}.sky-foundation-relationship-placement{display:grid;grid-template-rows:${SIZE}px 18px;align-items:center;justify-items:center;align-self:stretch;min-width:0;width:100%;overflow:visible}.sky-foundation-relationship-placement--left{grid-area:left}.sky-foundation-relationship-placement--right{grid-area:right}.sky-foundation-relationship-symbol-pair{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;min-width:0;height:${SIZE}px;overflow:visible}.sky-foundation-relationship-in{flex:0 0 auto;color:#625b55;font:750 .64rem/1 system-ui,sans-serif}.sky-foundation-relationship-glyph,.sky-foundation-relationship-sign{display:grid;place-items:center;width:${SIZE}px;height:${SIZE}px;min-width:${SIZE}px;min-height:${SIZE}px;max-width:${SIZE}px;max-height:${SIZE}px;overflow:visible}.sky-foundation-relationship-glyph>svg[data-relationship-canonical-host="${OWNER}"],.sky-foundation-relationship-sign>svg[data-relationship-canonical-host="${OWNER}"]{display:block;width:${SIZE}px!important;height:${SIZE}px!important;min-width:${SIZE}px;min-height:${SIZE}px;max-width:${SIZE}px;max-height:${SIZE}px;overflow:visible;transform:none!important}.sky-foundation-relationship-glyph--aspect{grid-area:aspect;align-self:center;justify-self:center}.sky-foundation-relationship-copy{display:grid;place-items:center;min-width:0;width:100%;height:18px;overflow:visible;color:#625b55}.sky-foundation-relationship-copy small{display:flex;align-items:center;justify-content:center;width:100%;height:18px;min-width:0;overflow:visible;color:#625b55;font:850 .67rem/18px system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:center;white-space:nowrap}.sky-foundation-relationship-orb{grid-area:orb;align-self:center;justify-self:center;display:grid;place-items:center;height:18px;min-width:40px;color:var(--relationship-stripe);text-align:center;white-space:nowrap;font:900 .61rem/18px system-ui,sans-serif;font-variant-numeric:tabular-nums}#skyFoundationRelationshipList{scrollbar-width:thin;scrollbar-color:#8d8d8d transparent;scrollbar-gutter:stable}#skyFoundationRelationshipList::-webkit-scrollbar{width:8px;height:8px}#skyFoundationRelationshipList::-webkit-scrollbar-track{background:transparent}#skyFoundationRelationshipList::-webkit-scrollbar-thumb{border:2px solid transparent;border-radius:999px;background:#8d8d8d;background-clip:padding-box}#skyFoundationRelationshipList::-webkit-scrollbar-button{display:none;width:0;height:0}@media(max-width:620px){.sky-foundation-relationship-row{column-gap:2px;padding:4px 6px 3px 12px}.sky-foundation-relationship-symbol-pair{gap:2px}.sky-foundation-relationship-in{font-size:.6rem}.sky-foundation-relationship-copy small{font-size:.64rem}}`;document.head.appendChild(s)}
function entry(id){const r=window.RelphiGlyphRegistry;return r&&(r.get(id)||r.resolve(id))}
function key(id,color){return`${id}|${color}|plain`}
function glyphTemplateLab(){
  if(templateLab?.isConnected)return templateLab;
  templateLab=document.createElement('div');
  templateLab.id='skyRelationshipGlyphTemplateLabV35';
  templateLab.setAttribute('aria-hidden','true');
  Object.assign(templateLab.style,{position:'fixed',left:'-10000px',top:'0',width:`${SIZE}px`,height:`${SIZE}px`,opacity:'0',pointerEvents:'none',overflow:'visible',zIndex:'-1'});
  (document.body||document.documentElement).appendChild(templateLab);
  return templateLab;
}
function makeTemplate(id,color){
  const e=entry(id),component=window.RelphiGlyphComponent;if(!e||!component?.createBubble)return Promise.resolve(null);
  const k=key(e.id,color);if(templates.has(k))return templates.get(k);
  const p=(async()=>{
    const svg=document.createElementNS(NS,'svg');
    svg.setAttribute('viewBox',VIEWBOX);svg.setAttribute('preserveAspectRatio','xMidYMid meet');svg.setAttribute('width',String(SIZE));svg.setAttribute('height',String(SIZE));svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.dataset.relationshipCanonicalHost=OWNER;svg.dataset.canonicalGlyphId=e.id;
    glyphTemplateLab().appendChild(svg);
    try{
      const bubble=component.createBubble(svg,e.id,{radius:RADIUS,padding:1,color});
      bubble.circle.style.opacity='0';bubble.circle.setAttribute('aria-hidden','true');
      await Promise.resolve(bubble.ready);
      if(svg.querySelector('[data-fit-state="unresolved"]'))throw new Error(`Canonical relationship glyph did not resolve while mounted: ${e.id}`);
      return svg.cloneNode(true);
    }finally{svg.remove()}
  })().catch(error=>{templates.delete(k);console.error('[Sky Chart] Relationship glyph template failed',e.id,error);return null});
  templates.set(k,p);return p
}
async function cloneTemplate(id,color){const master=await makeTemplate(id,color);return master?master.cloneNode(true):null}
function signColor(index){
  const palette=window.RelphiSkyWheelSpec?.COLORS;
  const fallback=['#e53935','#f06b32','#f39a2e','#f5be3d','#f1dc43','#a9cf46','#43a85b','#2ca69b','#3285c7','#5961c8','#8c4fb4','#bd438e'];
  const n=Math.trunc(Number(index));return n>=0&&n<12?(Array.isArray(palette)&&palette.length>=12?palette[n]:fallback[n]):'#777';
}
window.RelphiRelationshipGlyphTemplates=Object.freeze({signColor,clone:cloneTemplate,prime:makeTemplate,colors:Object.freeze({A:COLORS.A,B:COLORS.B,aspects:Object.freeze({...ASPECT_COLORS})}),viewBox:VIEWBOX,radius:RADIUS,size:SIZE});
async function mountGlyph(slot,id,color,label){if(!slot||textEditing())return;const e=entry(id);if(!e)return;const k=key(e.id,color);if(slot.dataset.templateKey===k&&slot.firstElementChild)return;slot.dataset.templateKey=k;slot.setAttribute('title',label||e.name||e.id);const master=await makeTemplate(e.id,color);if(!master||slot.dataset.templateKey!==k||textEditing())return;const clone=master.cloneNode(true);clone.dataset.relationshipCanonicalHost=OWNER;slot.replaceChildren(clone);slot.dataset.relationshipGlyphOwner=OWNER;slot.dataset.canonicalGlyphReady='true'}
function decorateHouseCoordinate(small,coordinate,house,field){const valid=Number.isFinite(house)&&house>=1&&house<=12;if(valid&&window.RelphiHouseMedallion?.decorateCoordinate){window.RelphiHouseMedallion.decorateCoordinate(small,coordinate,house,field,false);return}small.dataset.relationshipCoordinate=coordinate;small.classList.remove('relphi-house-coordinate');if(small.textContent!==coordinate)small.replaceChildren(document.createTextNode(coordinate))}
function placement(row,side){const left=side==='left',cls=left?'left':'right';let group=row.querySelector(`:scope>.sky-foundation-relationship-placement--${cls}`);const glyph=group?.querySelector(`.sky-foundation-relationship-glyph--${cls}`)||row.querySelector(`:scope>.sky-foundation-relationship-glyph--${cls}`);let copy=group?.querySelector('.sky-foundation-relationship-copy');if(!copy){const copies=[...row.children].filter(n=>n.classList?.contains('sky-foundation-relationship-copy'));copy=left?copies[0]:copies[copies.length-1]}const small=copy?.querySelector('small'),si=Number(row.dataset[left?'leftSign':'rightSign']),sign=SIGNS[si],signName=SIGN_NAMES[si];if(!glyph||!copy||!small||!sign)return null;const raw=small.dataset.relationshipCoordinate||small.textContent.trim(),coordinate=(raw.match(/\d{1,2}°\d{2}′/)||[raw.split('·')[0].trim()])[0]||'',house=Number(row.dataset[left?'leftHouse':'rightHouse']),field=`${side}-house`;let signSlot=group?.querySelector('.sky-foundation-relationship-sign');if(!signSlot){signSlot=document.createElement('span');signSlot.className='sky-foundation-relationship-sign';signSlot.setAttribute('aria-label',signName)}let inWord=group?.querySelector('.sky-foundation-relationship-in');if(!inWord){inWord=document.createElement('span');inWord.className='sky-foundation-relationship-in';inWord.textContent='in';inWord.setAttribute('aria-hidden','true')}if(!group){group=document.createElement('span');group.className=`sky-foundation-relationship-placement sky-foundation-relationship-placement--${cls}`;row.insertBefore(group,glyph)}let pair=group.querySelector(':scope>.sky-foundation-relationship-symbol-pair');if(!pair){pair=document.createElement('span');pair.className='sky-foundation-relationship-symbol-pair';group.prepend(pair)}if(glyph.parentElement!==pair)pair.appendChild(glyph);if(row.dataset.learnRelationship==='true'&&row.dataset.bySignOnly==='true'){
    inWord.remove();signSlot.remove();
  }else{
    if(inWord.parentElement!==pair)pair.appendChild(inWord);
    if(signSlot.parentElement!==pair)pair.appendChild(signSlot);
  }if(pair.children[0]!==glyph)pair.insertBefore(glyph,pair.firstChild);if(!(row.dataset.learnRelationship==='true'&&row.dataset.bySignOnly==='true')){
    if(pair.children[1]!==inWord)pair.insertBefore(inWord,signSlot);
    if(pair.lastElementChild!==signSlot)pair.appendChild(signSlot);
  }if(copy.parentElement!==group)group.appendChild(copy);[...copy.childNodes].filter(n=>n!==small).forEach(n=>n.remove());if(row.dataset.learnRelationship==='true'&&row.dataset.bySignOnly==='true'){
    const house=Number(row.dataset[left?'leftHouse':'rightHouse']);
    decorateHouseCoordinate(small,'House',house,field);
    group.setAttribute('aria-label',signName+(Number.isInteger(house)&&house>=1&&house<=12?', House '+house:''));
  }else{
    decorateHouseCoordinate(small,coordinate,house,field);
    group.setAttribute('aria-label',`${row.dataset[left?'leftPlacement':'rightPlacement']} in ${signName}, ${coordinate}${Number.isFinite(house)&&house>0?`, house ${house}`:''}`);
  }return{glyph,signSlot,sign,signName}}
function rowSky(row,side){const field=side==='left'?'leftSky':'rightSky',explicit=String(row.dataset[field]||'').toUpperCase();if(explicit==='A'||explicit==='B')return explicit;const mode=String(row.dataset.relationshipMode||'A-B').toUpperCase();if(mode==='A-A')return'A';if(mode==='B-B')return'B';return side==='left'?'A':'B'}
function prepare(row){if(!(row instanceof HTMLElement))return;const aspect=String(row.dataset.aspect||'').toLowerCase(),left=placement(row,'left'),right=placement(row,'right');row.style.setProperty('--relationship-stripe',ASPECT_COLORS[aspect]||'#777');const orb=Number(row.dataset.sourceOrb);if(row.dataset.learnRelationship==='true'&&row.dataset.bySignOnly==='true')row.querySelector(':scope>.sky-foundation-relationship-orb')?.remove();else if(Number.isFinite(orb)){let b=row.querySelector(':scope>.sky-foundation-relationship-orb');if(!b){b=document.createElement('span');b.className='sky-foundation-relationship-orb';row.appendChild(b)}const text=`${orb.toFixed(2)}°`;if(b.textContent!==text)b.textContent=text;b.setAttribute('aria-label',`Orb ${orb.toFixed(2)} degrees`)}row.dataset.relationshipLayout='v35';row.dataset.lazyLeftSign=left?.sign||'';row.dataset.lazyRightSign=right?.sign||'';viewportObserver?.observe(row)}
function paint(row){if(!row?.isConnected||textEditing()||row.hidden)return;const aspect=String(row.dataset.aspect||'').toLowerCase(),left=row.querySelector('.sky-foundation-relationship-placement--left'),right=row.querySelector('.sky-foundation-relationship-placement--right'),leftSky=rowSky(row,'left'),rightSky=rowSky(row,'right'),leftColor=row.dataset.learnRelationship==='true'?signColor(row.dataset.leftSign):COLORS[leftSky]||COLORS.A,rightColor=row.dataset.learnRelationship==='true'?signColor(row.dataset.rightSign):COLORS[rightSky]||COLORS.B;const lg=left?.querySelector('.sky-foundation-relationship-glyph--left'),ls=left?.querySelector('.sky-foundation-relationship-sign'),rg=right?.querySelector('.sky-foundation-relationship-glyph--right'),rs=right?.querySelector('.sky-foundation-relationship-sign');if(lg)mountGlyph(lg,row.dataset.leftPlacement,leftColor,row.dataset.leftPlacement);if(ls&&row.dataset.lazyLeftSign)mountGlyph(ls,row.dataset.lazyLeftSign,leftColor,SIGN_NAMES[SIGNS.indexOf(row.dataset.lazyLeftSign)]);mountGlyph(row.querySelector('.sky-foundation-relationship-glyph--aspect'),aspect,ASPECT_COLORS[aspect]||'#777',aspect);if(rg)mountGlyph(rg,row.dataset.rightPlacement,rightColor,row.dataset.rightPlacement);if(rs&&row.dataset.lazyRightSign)mountGlyph(rs,row.dataset.lazyRightSign,rightColor,SIGN_NAMES[SIGNS.indexOf(row.dataset.lazyRightSign)]);row.dataset.relationshipGlyphRequested='true'}
window.RelphiRelationshipTileLayout=Object.freeze({
  createEmbedded(source){
    const row=source.cloneNode(true);
    row.querySelector(':scope>.inline-rel-detail')?.remove();
    row.removeAttribute('id');row.removeAttribute('aria-current');row.removeAttribute('aria-hidden');
    row.setAttribute('aria-expanded','false');row.hidden=false;
    row.className='sky-foundation-relationship-row';
    delete row.dataset.relationIndex;delete row.dataset.relationshipSelection;
    delete row.dataset.inlineRevealField;delete row.dataset.inlineRevealLevel;
    row.dataset.configurationAspect='true';
    return row;
  },
  paintEmbedded(row){prepare(row);paint(row)}
});
function paintVisible(){if(!list||textEditing())return;const margin=180,box=pageScrollMode()?{top:0,bottom:window.innerHeight||document.documentElement.clientHeight}:list.getBoundingClientRect();[...list.querySelectorAll('.sky-foundation-relationship-row')].forEach(row=>{if(row.hidden)return;const r=row.getBoundingClientRect();if(r.bottom>=box.top-margin&&r.top<=box.bottom+margin)paint(row)})}
function attach(next){const pageMode=pageScrollMode();if(next===list&&observerPageMode===pageMode)return;listObserver?.disconnect();viewportObserver?.disconnect();list=next;observerPageMode=pageMode;if(!list)return;viewportObserver='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(item=>{if(item.isIntersecting)paint(item.target)}),{root:pageMode?null:list,rootMargin:'180px 0px'}):null;listObserver=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1&&node.matches?.('.sky-foundation-relationship-row')){prepare(node);if(!viewportObserver)paint(node)}})));listObserver.observe(list,{childList:true,subtree:false});[...list.querySelectorAll('.sky-foundation-relationship-row')].forEach(prepare);if(!viewportObserver)requestAnimationFrame(paintVisible)}
function composeAll(){attach(document.getElementById('skyFoundationRelationshipList'));if(list)[...list.querySelectorAll('.sky-foundation-relationship-row')].forEach(row=>{if(row.dataset.relationshipLayout!=='v35')prepare(row)});if(!viewportObserver)requestAnimationFrame(paintVisible)}
function schedule(){if(queued||textEditing())return;queued=true;requestAnimationFrame(()=>{queued=false;composeAll()})}
function start(){style();composeAll();['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready','relphi:sky-intrasky-relationships-ready','relphi:sky-intrasky-b-relationships-ready'].forEach(n=>window.addEventListener(n,schedule));window.addEventListener('relphi:sky-foundation-filter-changed',()=>{if(!viewportObserver)schedule()});window.addEventListener('relphi:sky-text-editing-ended',()=>{schedule();requestAnimationFrame(paintVisible)});window.addEventListener('resize',schedule,{passive:true});document.getElementById('skyFoundationRelationshipList')?.addEventListener('scroll',()=>{if(!viewportObserver)schedule()},{passive:true});window.addEventListener('scroll',()=>{if(!viewportObserver&&pageScrollMode())schedule()},{passive:true})}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();
