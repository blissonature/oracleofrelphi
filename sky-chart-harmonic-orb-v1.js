// Harmonic Orb Theorem: one canonical aspect-phase model for Sky Chart.
(function(){
'use strict';
if(window.RelphiHarmonicOrb)return;
const sandbox=location.pathname.endsWith('astrology-foundations.html');
const defaults=()=>({mode:sandbox?'straight':'harmonic',straight:2,sun:12,moon:12,major:4,minor:2,other:1,solar:false,overrides:{}});
const modes={harmonic:'Harmonic Window',straight:'Straight Orb',custom:'Custom Orbs'};
const storageKey='relphiToleranceV1';
let rules=defaults(),revision=0;
if(!sandbox)try{Object.assign(rules,JSON.parse(window.RelphiSkyWorkingStorage.getItem(storageKey)))}catch{}
const planet=/^(mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto)$/i;
function orbFor(a,left='',right='',master=activeWindow){
  const pair=[left,right].map(x=>String(x).toLowerCase());
  if(rules.solar&&a.angle===0&&pair.includes('sun'))return 17;
  if(rules.mode==='harmonic')return master/a.harmonic;
  if(rules.mode==='straight')return rules.straight;
  const lights=pair.filter(x=>x==='sun'||x==='moon');
  if(lights.length)return Math.max(...lights.map(x=>rules[x]));
  if(!pair.every(x=>planet.test(x)))return rules.other;
  return rules.overrides[a.id]??rules[[0,60,90,120,180].includes(a.angle)?'major':'minor'];
}
// Only overlapping custom windows share a midpoint. Each side is independent.
const customRanges=new Map();
function rangeFor(a,left,right,master=activeWindow){
  if(rules.mode!=='custom'){
    const max=orbFor(a,left,right,master);
    return {lower:max,upper:max};
  }
  const key=left+'|'+right;
  if(!customRanges.has(key)){
    const caps=ASPECTS.map(target=>orbFor(target,left,right));
    const ranges=new Map();
    ASPECTS.forEach((target,i)=>{
      const max=caps[i],range={lower:max,upper:max};
      ASPECTS.forEach((other,j)=>{
        const gap=Math.abs(other.angle-target.angle);
        if(!gap||max+caps[j]<=gap)return;
        const side=other.angle<target.angle?'lower':'upper';
        range[side]=Math.min(range[side],gap/2);
      });
      ranges.set(target.id,range);
    });
    customRanges.set(key,ranges);
  }
  return customRanges.get(key).get(a.id);
}
function effectiveOrb(a,left,right,distance,master){
  const range=rangeFor(a,left,right,master);
  return distance<a.angle?range.lower:range.upper;
}
function phaseLimit(node,master=activeWindow){
  const d=node.dataset,a=BY_ID.get(d.aspect);
  return a?effectiveOrb(a,d.leftPlacement,d.rightPlacement,Number(d.aspectDistance),master)*a.harmonic:master;
}
// Resolve before display filters so hiding a winner cannot promote a competing aspect.
// The stable candidate pool remains intact for edits to individual aspect limits.
function closestEligible(distance,left,right,master=activeWindow){
  let winner=null,best=Infinity;
  for(const aspect of ASPECTS){
    const error=Math.abs(distance-aspect.angle);
    if(!Number.isFinite(error)||error>17||error>best+1e-9)continue;
    if(error>effectiveOrb(aspect,left,right,distance,master)+1e-9)continue;
    if(winner&&Math.abs(error-best)<=1e-9&&aspect.harmonic>=winner.harmonic)continue;
    winner=aspect;
    best=error;
  }
  return winner;
}
function qualifies(node,master=activeWindow){
  const d=node.dataset;
  if(d.bySignOnly==='true')return false;
  const winner=closestEligible(Number(d.aspectDistance),d.leftPlacement,d.rightPlacement,master);
  return !!winner&&winner.id===d.aspect;
}
function description(){
  return modes[rules.mode]+(rules.mode==='custom'?'': ' '+(rules.mode==='straight'?rules.straight:activeWindow)+'°')+(rules.solar?' · ☉ ☌ 17°':'');
}
function mount(host,fixed,onOrb){
  let aspect=fixed||ASPECTS[0];
  const field=(key,label)=>`<label>${label} <input type="number" min="0" max="12" step="0.05" data-key="${key}"></label>`;
  host.innerHTML=`<section class="relphi-tolerance">
    <label>Tolerance <select name="mode">${Object.entries(modes).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
    <div data-custom>${field('sun','Sun')}${field('moon','Moon')}${field('major','Major · planets')}${field('minor','Minor · planets')}${field('other','Other pairs')}
    <details><summary>Individual planetary aspects</summary>Blank uses the group orb. Luminaries take priority, using the wider orb when both are present.
    ${ASPECTS.map(a=>field(a.id,a.id)).join('')}</details></div>
    <label><input type="checkbox" name="solar"> Sun conjunctions · 17° exception</label>
    <label ${fixed?'hidden':''}>Aspect <select name="aspect">${ASPECTS.map(a=>`<option value="${a.id}">${a.id} · ${a.angle}°</option>`).join('')}</select></label>
    <label data-pair>Preview <select name="pair"><option value="mars">Planets</option><option value="sun">Sun</option><option value="moon">Moon</option><option value="asc">Other</option></select></label>
    <label><span></span><input type="number" min="0" max="12" step="any" name="amount"></label>
    <input aria-label="Adjust tolerance" type="range" min="0" max="12" step=".05">
    <output></output><small role="status"></small>
    <details><summary>How it’s calculated</summary>Equivalent harmonic window = orb × fundamental harmonic order. Divide the window by the order to recover the orb. Direct orbs can give equivalents above 12°.</details>
    <label>Preset <select name="preset"></select></label>
    <div class="tolerance-actions">${['Save','Save as','Rename','Duplicate','Delete','Reset'].map(x=>`<button type="button">${x}</button>`).join(' ')}</div>
    </section>`;
  const find=s=>host.querySelector(s),amount=find('[name=amount]'),slider=find('[type=range]'),pair=find('[name=pair]'),preset=find('[name=preset]');
  function paint(){
    const orb=orbFor(aspect,pair.value,'venus'),harmonic=rules.mode==='harmonic',locked=orb===17;
    find('[name=mode]').value=rules.mode;
    find('[name=solar]').checked=rules.solar;
    find('[data-custom]').hidden=rules.mode!=='custom';
    find('[data-pair]').hidden=rules.mode!=='custom'&&!rules.solar;
    host.querySelectorAll('[data-key]').forEach(input=>{
      const k=input.dataset.key;
      if(document.activeElement!==input)input.value=(BY_ID.has(k)?rules.overrides[k]:rules[k])??'';
    });
    find('label span').textContent=harmonic?'Window °':rules.mode==='custom'&&pair.value==='mars'?'This aspect °':'Orb °';
    for(const input of [amount,slider]){
      input.disabled=locked;
      input.max=locked?17:12;
      if(input!==document.activeElement||input===slider)input.value=harmonic&&!locked?activeWindow:orb;
    }
    find('output').textContent='±'+Number(orb.toFixed(3))+'° × '+aspect.harmonic+' = '+Number((orb*aspect.harmonic).toFixed(3))+'° harmonic window';
    const near=ASPECTS.filter(x=>x!==aspect).sort((x,y)=>Math.abs(x.angle-aspect.angle)-Math.abs(y.angle-aspect.angle))[0];
    const gap=Math.abs(near.angle-aspect.angle);
    find('small').textContent=orb>gap/2?'Beyond '+gap/2+'°, overlapping matches go to the closest eligible aspect, including '+near.id+' ('+near.angle+'°).':'';
    const range=rangeFor(aspect,pair.value,'venus');
    if(rules.mode==='custom'){
      const low=Math.max(0,aspect.angle-range.lower),high=Math.min(180,aspect.angle+range.upper);
      const clipped=range.lower<orb||range.upper<orb;
      find('small').textContent='Effective separation '+low+'°–'+high+'°.'+
        (clipped?' Overlapping orbs stop at the midpoint between aspects.':'');
      if(clipped)find('output').textContent='Configured maximum '+find('output').textContent;
    }
    onOrb?.(orb,range);
  }
  function change(master=activeWindow){
    customRanges.clear();
    revision++;
    if(!sandbox)try{window.RelphiSkyWorkingStorage.setItem(storageKey,JSON.stringify(rules))}catch{}
    if(master!==activeWindow)setWindow(master);
    else window.dispatchEvent(new CustomEvent('relphi:sky-harmonic-window-model-changed',{detail:{harmonicWindow:master}}));
    paint();
  }
  function adjust(n){
    if(slider.disabled)return;
    if(rules.mode==='harmonic')return change(n);
    if(rules.mode==='straight')rules.straight=n;
    else if(pair.value==='mars')rules.overrides[aspect.id]=n;
    else rules[pair.value==='asc'?'other':pair.value]=n;
    change();
  }
  host.oninput=({target:t})=>{
    if(t.name==='preset')return;
    if(t.name==='aspect'){aspect=BY_ID.get(t.value);return paint()}
    if(t===pair)return paint();
    if(t.name==='mode')rules.mode=t.value;
    else if(t.name==='solar')rules.solar=t.checked;
    else{
      const k=t.dataset.key;
      if(!t.value&&BY_ID.has(k))delete rules.overrides[k];
      else if(!t.value||!t.validity.valid)return;
      else if(t===amount||t===slider)return adjust(+t.value);
      else (BY_ID.has(k)?rules.overrides:rules)[k]=+t.value;
    }
    change();
  };
  host.onfocusout=()=>queueMicrotask(()=>{if(host.isConnected)paint()});
  const key='relphiTolerancePresetsV1';
  const read=()=>new Map(JSON.parse(localStorage.getItem(key)||'[]'));
  function list(name=''){
    preset.replaceChildren(new Option('Choose…',''),new Option('Luminaries · 17/12/4/2/1','*'),...[...read().keys()].map(n=>new Option(n,n)));
    preset.value=name;
    host.querySelectorAll('button').forEach(b=>b.disabled=['Rename','Delete'].includes(b.textContent)&&(!name||name==='*'));
  }
  preset.onchange=()=>{
    const name=preset.value;if(!name)return;
    const saved=name==='*'?{...defaults(),mode:'custom',solar:true,master:7}:read().get(name);
    if(saved){const {master,...rest}=saved;rules=rest;change(master)}
    list(name);
  };
  host.onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    const action=e.target.textContent,old=preset.value;
    if(action==='Reset'){rules=defaults();change(DEFAULT_WINDOW);return list()}
    const all=read();
    let name=old;
    if(action==='Delete'){
      if(!confirm('Delete '+old+'?'))return;
      all.delete(old);name='';
    }else{
      if(action!=='Save'||!old||old==='*'){
        name=prompt('Preset name',action==='Duplicate'?old+' copy':'')?.trim();
        if(!name||name==='*')return;
        if(all.has(name))return alert('Choose a different preset name.');
      }
      all.set(name,action==='Rename'?all.get(old):{...rules,master:activeWindow});
      if(action==='Rename')all.delete(old);
    }
    localStorage.setItem(key,JSON.stringify([...all]));list(name);
  };
  list();paint();
  return {paint,refresh:()=>{list(preset.value);paint()},drag:orb=>adjust(Math.min(12,orb*(rules.mode==='harmonic'?aspect.harmonic:1)))};
}

const DEFAULT_WINDOW=7;
const MAX_WINDOW=12;
const WINDOW_STEP=.05;
const WINDOW_STORAGE_KEY='relphiSkyHarmonicWindowV1';
const ASPECTS=Object.freeze([
  Object.freeze({id:'conjunction',angle:0,numerator:0,harmonic:1,color:'#e53935'}),
  Object.freeze({id:'semi-sextile',angle:30,numerator:1,harmonic:12,color:'#7c9b49'}),
  Object.freeze({id:'octile',angle:45,numerator:1,harmonic:8,color:'#b86d43'}),
  Object.freeze({id:'sextile',angle:60,numerator:1,harmonic:6,color:'#d3b727'}),
  Object.freeze({id:'quintile',angle:72,numerator:1,harmonic:5,color:'#8b6cc2'}),
  Object.freeze({id:'square',angle:90,numerator:1,harmonic:4,color:'#d6534d'}),
  Object.freeze({id:'trine',angle:120,numerator:1,harmonic:3,color:'#4e9e69'}),
  Object.freeze({id:'tri-octile',angle:135,numerator:3,harmonic:8,color:'#9f5944'}),
  Object.freeze({id:'bi-quintile',angle:144,numerator:2,harmonic:5,color:'#7655aa'}),
  Object.freeze({id:'quincunx',angle:150,numerator:5,harmonic:12,color:'#4b8e88'}),
  Object.freeze({id:'opposition',angle:180,numerator:1,harmonic:2,color:'#5961c8'})
]);
const BY_ID=new Map(ASPECTS.map(aspect=>[aspect.id,aspect]));
let activeWindow=DEFAULT_WINDOW;
try{
  const stored=window.RelphiSkyWorkingStorage.getItem(WINDOW_STORAGE_KEY);
  if(stored!==null&&String(stored).trim()!==''){
    const saved=Number(stored);
    if(Number.isFinite(saved)&&saved>=0)activeWindow=Math.min(MAX_WINDOW,saved);
  }
}catch(_){}
function clampWindow(value){const n=Number(value);return Number.isFinite(n)&&n>=0?Math.min(MAX_WINDOW,n):DEFAULT_WINDOW}
function syncVisibleControls(sourceInput=null){
  const value=String(activeWindow),max=String(MAX_WINDOW);
  document.querySelectorAll('[data-harmonic-window-input],[data-vocab-harmonic-window-input]').forEach(input=>{
    if(input!==sourceInput)input.value=value;
    input.setAttribute('aria-valuenow',value);
    input.setAttribute('aria-valuemax',max);
    input.setAttribute('aria-invalid','false');
    input.setCustomValidity?.('');
  });
}
function setWindow(value,sourceInput=null){
  const next=clampWindow(value),changed=next!==activeWindow;
  activeWindow=next;
  try{window.RelphiSkyWorkingStorage.setItem(WINDOW_STORAGE_KEY,String(activeWindow))}catch(_){}
  document.documentElement.dataset.skyHarmonicWindow=String(activeWindow);
  syncVisibleControls(sourceInput);
  if(changed)window.dispatchEvent(new CustomEvent('relphi:sky-harmonic-window-model-changed',{detail:{harmonicWindow:activeWindow}}));
  return activeWindow;
}
function getWindow(){return activeWindow}
// A reveal helper advances to the first whole degree admitting a hidden match.
function nextRevealWindow(phases,current=getWindow(),max=MAX_WINDOW){
  if(rules.mode!=="harmonic")return null;
  const candidates=phases.filter(phase=>Number.isFinite(phase)&&phase>current+1e-8&&phase<=max+1e-8);
  if(!candidates.length)return null;
  return Math.min(max,Math.max(Math.floor(current)+1,Math.ceil(Math.min(...candidates)-1e-8)));
}

function harmonicWindowInput(target){
  return target?.closest?.('[data-harmonic-window-input],[data-vocab-harmonic-window-input]')||null;
}
function stepWindow(input,direction){
  const current=Number(String(input?.value??activeWindow).trim().replace(',','.'));
  const base=Number.isFinite(current)?current:activeWindow;
  const next=clampWindow(Math.max(0,Math.round((base+direction*WINDOW_STEP)*100)/100));
  if(input)input.value=String(next);
  return setWindow(next,input);
}
document.addEventListener('keydown',event=>{
  const input=harmonicWindowInput(event.target);
  if(!input||(event.key!=='ArrowUp'&&event.key!=='ArrowDown'))return;
  event.preventDefault();
  event.stopPropagation();
  stepWindow(input,event.key==='ArrowUp'?1:-1);
});
// The [data-filter="orb"] control is the stable MAXIMUM candidate ceiling used
// to build the relationship pool. Reading it must never mutate the user's live
// Harmonic Window.
function windowFromControl(){return MAX_WINDOW}
function relationshipIdentity(node){
  const d=node?.dataset||{},mode=String(d.relationshipMode||'A-B').toUpperCase();
  const l=String(d.leftSky|| (mode==='B-B'?'B':'A')).toUpperCase(),r=String(d.rightSky||(mode==='A-A'?'A':'B')).toUpperCase();
  const left=String(d.leftPlacement||'').trim(),right=String(d.rightPlacement||'').trim(),aspect=String(d.aspect||'').trim();
  if(!left||!right||!aspect)return '';
  const pair=l===r?[left,right].sort():[left,right];return l+':'+pair[0]+'|'+aspect+'|'+r+':'+pair[1];
}
function metrics(distance,aspectLike,windowValue,left,right){
  const aspect=typeof aspectLike==='string'?BY_ID.get(aspectLike):aspectLike;
  if(!aspect)return null;
  const masterWindow=left&&right?effectiveOrb(aspect,left.id,right.id,distance,clampWindow(windowValue))*aspect.harmonic:clampWindow(windowValue);
  const signedOrdinaryOrb=Number(distance)-aspect.angle;
  const ordinaryOrb=Math.abs(signedOrdinaryOrb);
  // Fundamental-harmonic rule: local error from THIS aspect target is multiplied by n.
  // Do not wrap the result around 360: wrapping aliases an exact conjunction into
  // opposition/trine/square/etc. because those higher transforms also land on 0°.
  const signedPhaseError=signedOrdinaryOrb*aspect.harmonic;
  const phaseError=Math.abs(signedPhaseError);
  const fraction=masterWindow>0?phaseError/masterWindow:(phaseError===0?0:Infinity);
  const coherence=phaseError===0&&masterWindow===0?1:(masterWindow>0&&phaseError<=masterWindow?Math.cos(Math.min(1,fraction)*Math.PI/2)**2:0);
  return Object.freeze({ordinaryOrb,signedOrdinaryOrb,harmonicOrder:aspect.harmonic,harmonicNumerator:aspect.numerator,signedPhaseError,phaseError,masterWindow,windowFraction:fraction,coherence,coherencePercent:coherence*100,active:left&&right?closestEligible(Number(distance),left.id,right.id,clampWindow(windowValue))?.id===aspect.id:phaseError<=masterWindow});
}
function motion(metricsLike,leftVelocity,rightVelocity){
  const lv=Number(leftVelocity),rv=Number(rightVelocity);
  if(!metricsLike||!Number.isFinite(lv)||!Number.isFinite(rv))return Object.freeze({available:false,relativeVelocity:NaN,harmonicVelocity:NaN,applying:null,timeToExactitudeDays:NaN});
  const relativeVelocity=rv-lv;
  const harmonicVelocity=relativeVelocity*metricsLike.harmonicOrder;
  const now=Math.abs(metricsLike.signedPhaseError);
  const later=Math.abs(metricsLike.signedPhaseError+harmonicVelocity/24);
  const applying=later<now;
  const timeToExactitudeDays=Math.abs(harmonicVelocity)>1e-12?Math.abs(metricsLike.signedPhaseError/harmonicVelocity):Infinity;
  return Object.freeze({available:true,relativeVelocity,harmonicVelocity,applying,timeToExactitudeDays});
}
function relation(left,right,aspect,distance,windowValue,candidate=false){
  if(candidate&&Math.abs(distance-aspect.angle)>17)return null;
  const m=metrics(distance,aspect,windowValue,left,right);
  if(!m||(!candidate&&!m.active))return null;
  // Retain all potential direct orbs for live edits without rebuilding the wheel.
  const solar=aspect.angle===0&&[left.id,right.id].some(id=>/^sun$/i.test(id));
  if(candidate&&m.ordinaryOrb>(solar?17:MAX_WINDOW))return null;
  const temporal=motion(m,left?.angularVelocity??left?.velocity??left?.item?.angularVelocity??left?.item?.velocity??left?.item?.speed,right?.angularVelocity??right?.velocity??right?.item?.angularVelocity??right?.item?.velocity??right?.item?.speed);return{left,right,aspect,distance,orb:m.ordinaryOrb,...m,temporal}}
window.addEventListener('relphi:sky-orb-limit-changed',event=>{const value=event.detail?.harmonicWindow??event.detail?.orb;if(value!=null)setWindow(value)});
window.RelphiHarmonicOrb=Object.freeze({mount,qualifies,phaseLimit,description,get revision(){return revision},get mode(){return rules.mode},theorem:'ordinary orb × fundamental harmonic order = harmonic phase error',defaultWindow:DEFAULT_WINDOW,maxWindow:MAX_WINDOW,windowStep:WINDOW_STEP,aspects:ASPECTS,byId:id=>BY_ID.get(String(id||''))||null,clampWindow,setWindow,getWindow,nextRevealWindow,stepWindow,syncVisibleControls,windowFromControl,relationshipIdentity,metrics,motion,relation,candidate:(left,right,a,d)=>relation(left,right,a,d,activeWindow,true)});
})();