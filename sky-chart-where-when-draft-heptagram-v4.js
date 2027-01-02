// Fixed-instant Where and When preview. Renders directly into the footer-owned heptagram mount.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyWhereWhenDraftHeptagramV4)return;
window.__relphiSkyWhereWhenDraftHeptagramV4=true;
window.__relphiSkyWhereWhenDraftHeptagramV3=true;
window.__relphiSkyWhereWhenDraftHeptagramV2=true;
window.__relphiSkyWhereWhenDraftHeptagramV1=true;

const NS='http://www.w3.org/2000/svg';
const planetaryTime=window.RelphiPlanetaryTime;
const COLORS=planetaryTime.COLORS;
const timers={A:0,B:0},renderToken={A:0,B:0};

function installStyle(){
  if(document.getElementById('skyWhereWhenDraftHeptagramStyleV4'))return;
  const node=document.createElement('style');node.id='skyWhereWhenDraftHeptagramStyleV4';
  node.textContent=`
    .sky-where-when-heptagram-slot{display:grid;place-items:center;align-content:start;row-gap:10px;width:100%;min-height:176px;padding:6px 0 8px;box-sizing:border-box;overflow:visible!important}
    .sky-where-when-heptagram-slot[data-draft-heptagram-ready="true"] [data-sky-heptagram-frame]{display:none!important}
    .sky-where-when-heptagram-slot [data-sky-heptagram-frame]{display:block;width:min(100%,176px);margin:0 auto}
    .sky-where-when-heptagram-slot [data-sky-heptagram-frame] .sky-ph-heptagram{display:block;width:100%;height:auto}
    .sky-where-when-draft-heptagram{display:block!important;width:min(100%,176px)!important;height:auto!important;max-height:176px!important;overflow:visible!important;margin:0 auto!important}
    .sky-where-when-heptagram-slot .sky-ph-jump{justify-self:center;max-width:100%;margin:0 auto}
    .sky-where-when-heptagram-slot .sky-ph-jump-title{white-space:nowrap}
    .sky-ww-planetary-rulers{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:0 auto -3px;color:#2a2623;font:700 11px/1.35 system-ui,sans-serif;white-space:nowrap}
    .sky-ww-planetary-rulers{flex-wrap:wrap;white-space:normal}
    .sky-ww-phase-label{flex-basis:100%;text-align:center;font-weight:500;color:#625a53}
    .sky-ww-planetary-ruler{display:inline-flex;align-items:center;gap:4px}
    .sky-ww-planetary-ruler-art{width:19px;height:19px;overflow:visible;flex:none}
    .sky-ww-planetary-ruler-dot{color:#a69e96;font-size:14px;font-weight:500}
  `;document.head.appendChild(node);
}
function editor(slot){return document.querySelector(`.sky-where-when-editor[data-slot="${slot}"]`)}
function mount(slot){return editor(slot)?.querySelector(`[data-ww-heptagram-slot="${slot}"]`)||null}
function field(form,name){return String(form?.querySelector(`[data-ww-field="${name}"]`)?.value||'').trim()}
function canonicalLocation(form){
  const inferred=form?.querySelector('.sky-location-confirmation[data-location-source="placement-inference"] .sky-inferred-location-value')?.textContent?.trim();
  if(inferred)return inferred;
  const rows=form?.querySelectorAll('.sky-location-confirmation p')||[],found=[...rows].find(node=>/^Location found:/i.test(String(node.textContent||'').trim()));
  return String(found?.textContent||'').replace(/^Location found:\s*/i,'').trim()||field(form,'location-query');
}
function packet(slot){
  const form=editor(slot);if(!form)return null;
  // A planetary day begins at sunrise, so a civil calendar date alone cannot
  // identify even the day ruler. Unknown time therefore has no temporal
  // heptagram, rather than a guessed or partial one.
  if(form.querySelector('[data-ww-field="time-unknown"]')?.checked===true)return null;
  const date=field(form,'date'),time=field(form,'time'),timeZone=field(form,'timezone'),latitudeRaw=field(form,'latitude'),longitudeRaw=field(form,'longitude');
  if(!date||!time||!timeZone||latitudeRaw===''||longitudeRaw==='')return null;
  const latitude=Number(latitudeRaw),longitude=Number(longitudeRaw);if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<-90||latitude>90||longitude<-180||longitude>180)return null;
  const DateTime=window.luxon?.DateTime;if(!DateTime)return null;const now=form.querySelector('[data-ww-field="now"]')?.checked===true;const held=String(form.dataset.nowInstant||'');const local=now?DateTime.fromISO(held,{setZone:true}).setZone(timeZone):DateTime.fromISO(`${date}T${time}`,{zone:timeZone,setZone:true});if(!local.isValid)return null;
  return{date:now?local.toFormat('yyyy-MM-dd'):date,time:now?local.toFormat('HH:mm:ss'):time,timeZone,latitude,longitude,location:canonicalLocation(form),instant:local.toUTC().toJSDate(),instantIso:local.toUTC().toISO()};
}
function svg(name,attrs={}){const node=document.createElementNS(NS,name);Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)));return node}
function buildPreview(p){
  const model=planetaryTime.at(p.instant,p.latitude,p.longitude,p.timeZone);
  if(!model)return null;
  const root=svg('svg',{viewBox:'0 0 360 360',preserveAspectRatio:'xMidYMid meet',class:'sky-ph-heptagram sky-where-when-draft-heptagram',role:'img'});
  root.dataset.draftWhereWhen='true';
  planetaryTime.renderSky(root,model);
  return root;
}
function planetaryHoursHref(p){return window.RelphiSkyWhereWhen.planetaryHoursHref({...p,instant:p.instantIso})}
function rulerLabel(dayKey,hourKey,phase){
  const label=document.createElement('div');label.className='sky-ww-planetary-rulers';label.dataset.planetaryRulers='true';
  const title=key=>key.charAt(0).toUpperCase()+key.slice(1);
  for(const [key,role] of [[dayKey,'Day'],[hourKey,'Hour']]){
    const item=document.createElement('span');item.className='sky-ww-planetary-ruler';item.dataset.ruler=key;item.dataset.role=role.toLowerCase();
    const mark=document.createElementNS(NS,'svg');mark.classList.add('sky-ww-planetary-ruler-art');mark.setAttribute('viewBox','0 0 40 40');mark.setAttribute('aria-hidden','true');
    const anchor=svg('g',{transform:'translate(20 20)'});
    mark.append(anchor);item.append(mark,document.createTextNode(title(key)+' '+role));label.append(item);
    if(role==='Day'){const divider=document.createElement('span');divider.className='sky-ww-planetary-ruler-dot';divider.textContent='·';label.append(divider)}
    const drawing=window.RelphiGlyphComponent?.draw?.(anchor,key,{radius:17,color:COLORS[key],padding:1});
    if(drawing?.catch)drawing.catch(error=>console.warn('Day/Hour glyph unavailable',error));
  }
  if(phase){const detail=document.createElement('span');detail.className='sky-ww-phase-label';const bright=phase.bright??phase.half==='bright';detail.textContent=(bright?'Bright':'Dark')+' hour '+phase.halfHour+' of 12 · '+phase.recurrence+' of '+phase.totalOccurrences;label.append(detail);}
  return label;
}
function clearDraft(target){target?.querySelectorAll('[data-planetary-rulers="true"],[data-draft-where-when-link="true"],[data-draft-where-when="true"],.sky-where-when-ph-jump').forEach(node=>node.remove());target?.removeAttribute('data-draft-heptagram-ready')}
async function renderNow(slot){
  timers[slot]=0;const token=++renderToken[slot],form=editor(slot),target=mount(slot);if(!form||!target)return;const p=packet(slot);if(!p){clearDraft(target);return}
  try{
    const preview=buildPreview(p);if(!preview){clearDraft(target);return;}const jump=document.createElement('a');jump.className='sky-ph-jump';jump.dataset.draftWhereWhenLink='true';jump.href=planetaryHoursHref(p);jump.setAttribute('aria-label','Open this time in Planetary Calendar');preview.style.visibility='hidden';jump.style.position='absolute';jump.style.pointerEvents='none';jump.append(preview);target.append(jump);
    const canonical=window.RelphiSkyHeptagramCanonical;if(canonical?.correct)await canonical.correct(preview);if(token!==renderToken[slot]||!preview.isConnected){jump.remove();return}target.querySelectorAll('[data-draft-where-when-link="true"],[data-planetary-rulers="true"]').forEach(old=>{if(old!==jump)old.remove()});target.insertBefore(rulerLabel(preview.dataset.planetaryDay,preview.dataset.planetaryHour,preview.dataset),jump);jump.style.position='';jump.style.pointerEvents='';preview.style.visibility='visible';target.dataset.draftHeptagramReady='true';
  }catch(error){if(token===renderToken[slot])clearDraft(target);console.error('Where/When moment preview failed:',error)}
}
function schedule(slot,delay=0){if(!slot||!(slot in timers))return;clearTimeout(timers[slot]);timers[slot]=window.setTimeout(()=>void renderNow(slot),delay)}
function start(){
  installStyle();document.addEventListener('input',event=>{const form=event.target.closest?.('.sky-where-when-editor');if(form&&event.target.matches?.('[data-ww-field]'))schedule(form.dataset.slot,35)},true);document.addEventListener('change',event=>{const form=event.target.closest?.('.sky-where-when-editor');if(form&&event.target.matches?.('[data-ww-field]'))schedule(form.dataset.slot,10)},true);
  window.addEventListener('relphi:sky-where-when-editor-ready',event=>schedule(event.detail?.slot,0));window.addEventListener('relphi:sky-drawer-closed',event=>{if(event.detail?.drawer==='where'){const slot=event.detail?.slot;clearTimeout(timers[slot]);renderToken[slot]=(renderToken[slot]||0)+1}});
}
window.RelphiSkyWhereWhenDraftHeptagram=Object.freeze({render:schedule,refresh:()=>['A','B'].forEach(slot=>schedule(slot,0)),renderNow,buildPreview,rulerLabel});
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();
