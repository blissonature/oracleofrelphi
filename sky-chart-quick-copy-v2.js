// Clipboard behavior only. Persistent Placements chrome is owned by the Sky-card shell.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyQuickCopyV5)return;
window.__relphiSkyQuickCopyV5=true;
window.__relphiSkyQuickCopyV4=true;
window.__relphiSkyQuickCopyV3=true;

let queued=false;
function installStyles(){
  if(document.getElementById('skyQuickCopyV5Styles'))return;
  const style=document.createElement('style');style.id='skyQuickCopyV5Styles';
  style.textContent=`
    .sky-quick-copy-button{appearance:none;border:1px solid rgba(31,27,24,.18);border-radius:50%;background:#fff;color:#2d2824;padding:0;font:850 .62rem/1 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
    .sky-quick-copy-button:hover,.sky-quick-copy-button:focus-visible{background:#f4efe8;border-color:rgba(31,27,24,.38);outline:none}
    .sky-quick-copy-button[data-copy-state="done"]{border-color:color-mix(in srgb,var(--slot-color,#555) 42%,rgba(31,27,24,.18));background:color-mix(in srgb,var(--slot-color,#555) 8%,#fff);color:var(--slot-color,#555)}
    .sky-card-hit-detail-copy .sky-card-hit-copy-one{justify-self:start;margin-top:.18rem}
  `;document.head.appendChild(style);
}
function slotFor(node){return node?.closest('#skyFoundationA')?'A':node?.closest('#skyFoundationB')?'B':''}
function skyName(slot){const panel=document.getElementById(slot==='A'?'skyFoundationA':'skyFoundationB');const name=(panel?.querySelector('.sky-foundation-name')?.textContent||`Sky ${slot}`).replace(/\s+/g,' ').trim();return name||`Sky ${slot}`}
function clean(value){return String(value||'').replace(/\s+/g,' ').trim()}
async function writeClipboard(text){
  if(!text)return;
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return}
  const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');Object.assign(area.style,{position:'fixed',opacity:'0',pointerEvents:'none',left:'-9999px'});document.body.appendChild(area);area.select();const ok=document.execCommand('copy');area.remove();if(!ok)throw new Error('Copy command failed');
}
function copied(button,label='Copy'){if(!button)return;button.dataset.copyState='done';button.textContent='Copied';window.setTimeout(()=>{if(!button.isConnected)return;button.dataset.copyState='';button.textContent=label},1400)}
function failed(button,label='Copy'){if(!button)return;button.textContent='Copy failed';window.setTimeout(()=>{if(button.isConnected)button.textContent=label},1600)}
function placementRowFields(row){
  const nameNode=row.querySelector('.sky-foundation-row-name'),name=clean(nameNode?.textContent),motion=nameNode?.querySelector('.sky-placement-rx')?' Rx':'',coordinate=clean(row.querySelector('.sky-foundation-coordinate')?.textContent),houseHost=row.querySelector('.sky-foundation-house'),houseNumber=clean(houseHost?.dataset?.house),house=houseNumber?`H${houseNumber}`:clean(houseHost?.textContent);
  return {name,motion,coordinate,house};
}
function placementMarkdown(view){
  const slot=slotFor(view),name=skyName(slot);
  const rows=[...view.querySelectorAll('.sky-foundation-row')].map(row=>{const {name,motion,coordinate,house}=placementRowFields(row),body=name+motion;if(!body)return'';return`- **${body}** — ${[coordinate,house].filter(Boolean).join(' · ')}`}).filter(Boolean);
  return rows.length?[`### ${name} — Placements`,'',...rows].join('\n'):'';
}
function placementDetailMarkdown(detail){
  const row=detail?.previousElementSibling;
  if(!row?.matches('.sky-foundation-row')||row.dataset.canonicalLedgerIdentity!==detail.dataset.placementDetail)return'';
  const {name,motion,coordinate,house}=placementRowFields(row);
  const state=window.RelphiSkyRelationshipDisplay?.getState?.()||{glyphs:true,names:true,referents:true};
  const mode=state.glyphs?(state.names?'unicode-name':'unicode'):'name';
  // A standalone placement needs an identity even when only Referents are selected.
  const symbol=(id,fallback)=>window.RelphiGlyphCopySerializer?.serializeGlyph(id,mode)||fallback;
  const sections=[...detail.querySelectorAll('[data-referent-kind]')].map(section=>({kind:section.dataset.referentKind,label:clean(section.querySelector('small')?.textContent),name:clean(section.querySelector('strong')?.textContent),meaning:clean(section.querySelector('span')?.textContent)}));
  const sign=sections.find(section=>section.kind==='sign')?.name||'';
  const body=symbol(detail.dataset.placementDetail,name)+motion;
  const signToken=symbol(sign,sign);
  const position=sign&&coordinate.endsWith(sign)?[coordinate.slice(0,-sign.length).trim(),signToken].filter(Boolean).join(' '):coordinate;
  const heading=[body.trim()? `**${body.trim()}**`:'',[position,house].filter(Boolean).join(' · ')].filter(Boolean).join(' — ');
  if(!heading)return'';
  const lines=[`### ${skyName(slotFor(detail))} — Placement`,'',heading];
  if(state.referents){
    lines.push('',...sections.map(section=>{
      const value=section.kind==='decan'?[section.name,section.meaning].filter(Boolean).join(' — '):section.meaning;
      return value?`- ${section.label}: ${value}`:'';
    }).filter(Boolean));
  }
  return lines.join('\n');
}
function cardHitMarkdown(section){
  const heading=clean(section.querySelector('.sky-card-hit-detail-copy h3')?.textContent),description=clean(section.querySelector('.sky-card-hit-detail-copy p')?.textContent);if(!heading)return'';
  const lines=[...section.querySelectorAll('.sky-card-hit-placement')].map(item=>{const main=clean(item.querySelector('.sky-card-hit-placement-main')?.textContent),meta=clean(item.querySelector('.sky-card-hit-placement-meta')?.textContent),why=clean(item.querySelector('.sky-card-hit-placement-why')?.textContent);return`- **${[[main,meta].filter(Boolean).join(' · '),why].filter(Boolean).join(' · ')}**`});
  return[`### ${heading}`,'',description?`**${description}**`:'','',...lines].filter((line,index,array)=>line!==''||array[index-1]!=='' ).join('\n');
}
function placementViewFor(button){return button?.closest('.sky-card-drawer[data-sky-drawer="placements"]')?.querySelector('.sky-where-when-placement-view')||null}
async function copyPlacements(button){const view=placementViewFor(button),text=placementMarkdown(view);if(!text)return;try{await writeClipboard(text);copied(button)}catch(error){console.error('[Sky Chart] Placements copy failed',error);failed(button)}}
async function copyPlacement(button){const text=placementDetailMarkdown(button.closest('[data-placement-detail]'));if(!text){failed(button);return}try{await writeClipboard(text);copied(button)}catch(error){console.error('[Sky Chart] Placement copy failed',error);failed(button)}}
async function copyCardHit(button){const section=button.closest('[data-card-hits-slot]'),text=cardHitMarkdown(section);if(!text)return;try{await writeClipboard(text);copied(button)}catch(error){console.error('[Sky Chart] Card Hit copy failed',error);failed(button)}}
async function copyWhereWhen(button){const text=window.RelphiSkyWhereWhen?.shareText?.(slotFor(button));if(!text){failed(button);return}try{await writeClipboard(text);copied(button)}catch(error){console.error('[Sky Chart] Where and When copy failed',error);failed(button)}}
function bindPlacementButton(button){const slot=slotFor(button);button.setAttribute('aria-label',`Copy all placements for ${skyName(slot)}`)}
function installCardHitButton(section){const copy=section?.querySelector('.sky-card-hit-detail-copy');if(!copy||copy.querySelector('[data-copy-card-hit]'))return;const button=document.createElement('button');button.type='button';button.className='sky-quick-copy-button sky-card-hit-copy-one';button.dataset.copyCardHit='true';button.textContent='Copy';const heading=clean(copy.querySelector('h3')?.textContent)||'this Card Hit';button.setAttribute('aria-label',`Copy ${heading} and its associated placements`);copy.appendChild(button)}
function hydrate(){queued=false;document.querySelectorAll('[data-copy-placements]').forEach(bindPlacementButton);document.querySelectorAll('.sky-card-hits-tab[data-card-hits-slot]').forEach(installCardHitButton)}
function schedule(){if(queued)return;queued=true;queueMicrotask(hydrate)}
function start(){installStyles();hydrate();const root=document.getElementById('skyFoundationRoot')||document.body;new MutationObserver(schedule).observe(root,{childList:true,subtree:true});document.addEventListener('click',event=>{const placement=event.target.closest('[data-copy-placement]');if(placement){event.preventDefault();event.stopPropagation();void copyPlacement(placement);return}const placements=event.target.closest('[data-copy-placements]');if(placements){event.preventDefault();event.stopPropagation();void copyPlacements(placements);return}const hit=event.target.closest('[data-copy-card-hit]');if(hit){event.preventDefault();event.stopPropagation();void copyCardHit(hit);return}const where=event.target.closest('[data-copy-where-when]');if(where){event.preventDefault();event.stopPropagation();void copyWhereWhen(where)}});['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready'].forEach(name=>window.addEventListener(name,schedule))}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();
