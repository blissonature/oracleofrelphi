// Aspect scope matrix v4: the sole owner of per-aspect visibility and popover geometry across A↔A, B↔B, and A↔B.
// The legacy aspect controller remains responsible only for generating intrasky B relationships and its control shell.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyAspectScopeMatrixV2)return;
window.__relphiSkyAspectScopeMatrixV1=true;window.__relphiSkyAspectScopeMatrixV2=true;

const ASPECTS=Object.freeze([
  {id:'conjunction',label:'Conjunction',angle:0},
  {id:'semi-sextile',label:'Semi-Sextile',angle:30},
  {id:'octile',label:'Octile',angle:45},
  {id:'sextile',label:'Sextile',angle:60},
  {id:'quintile',label:'Quintile',angle:72},
  {id:'square',label:'Square',angle:90},
  {id:'trine',label:'Trine',angle:120},
  {id:'tri-octile',label:'Tri-Octile',angle:135},
  {id:'bi-quintile',label:'Bi-Quintile',angle:144},
  {id:'quincunx',label:'Quincunx',angle:150},
  {id:'opposition',label:'Opposition',angle:180}
]);
const IDS=Object.freeze(ASPECTS.map(item=>item.id));
const SIGN_ASPECTS=Object.freeze(['conjunction','semi-sextile','sextile','square','trine','quincunx','opposition']);
const SIGN_STEPS=Object.freeze({conjunction:0,'semi-sextile':1,sextile:2,square:3,trine:4,quincunx:5,opposition:6});
// New By Sign preferences start disabled; preserve choices only after explicit selection in this version.
// Sign relationships are exclusively owned by the Learn template engine.
try{window.RelphiSkyWorkingStorage.removeItem('relphiSkyAspectBySignV2')}catch(_){}
const signSelected=new Set();
const GROUPS=Object.freeze([
  {id:'major',label:'Major',aspects:['conjunction','opposition','trine','square','sextile']},
  {id:'minor',label:'Minor',aspects:['semi-sextile','octile','tri-octile','quincunx']},
  {id:'harmonic',label:'Harmonic',aspects:['quintile','bi-quintile']}
]);
const GROUP_MAP=new Map(GROUPS.map(group=>[group.id,group]));
const SCOPES=Object.freeze([
  {id:'A-A',label:'A↔A'},
  {id:'B-B',label:'B↔B'},
  {id:'A-B',label:'A↔B'}
]);
const STORAGE_KEY='relphiSkyAspectMatrixV1';
const DEFAULT_ASPECTS=GROUP_MAP.get('major').aspects;
const state=Object.fromEntries(SCOPES.map(scope=>[scope.id,new Set(DEFAULT_ASPECTS)]));
const LEARN_IDS=SIGN_ASPECTS.filter(id=>id!=='conjunction');
const learn=()=>window.RelphiSkyStartupMode?.usesSignAspects?.()===true;
state.learn=new Set(LEARN_IDS);
let learnStepMode=false;
let degreePreferenceExplicit=false;
let inevitable=false;
const polarPairs=new Set(['asc|dsc','ic|mc','north-node|south-node','anti-vertex|vertex']);
function fixedOpposition(node){
  return relationshipMode(node)!=='A-B'&&normalize(node?.dataset?.aspect)==='opposition'&&polarPairs.has([node.dataset.leftPlacement,node.dataset.rightPlacement].sort().join('|'));
}
function allows(node,includeInevitable=inevitable){return !fixedOpposition(node)||includeInevitable;}
window.RelphiSkyAspectEligibility=Object.freeze({allows,inevitableEnabled:()=>inevitable,setInevitable});
(function loadPersistedState(){try{const saved=JSON.parse(window.RelphiSkyWorkingStorage.getItem(STORAGE_KEY)||'null');if(!saved||typeof saved!=='object')return;if(Array.isArray(saved.learn))state.learn=new Set(saved.learn.filter(id=>LEARN_IDS.includes(id)));inevitable=saved.inevitable===true;learnStepMode=saved.learnStep===true;if(learnStepMode)state.learn=new Set([LEARN_IDS.find(id=>state.learn.has(id))||LEARN_IDS[0]]);degreePreferenceExplicit=saved.degreePreferenceExplicit===true||(saved.degreePreferenceExplicit===undefined&&SCOPES.some(scope=>Array.isArray(saved[scope.id])&&saved[scope.id].length>0));if(degreePreferenceExplicit)SCOPES.forEach(scope=>{if(Array.isArray(saved[scope.id]))state[scope.id]=new Set(saved[scope.id].filter(id=>IDS.includes(id)))})}catch(_){}})();
let queued=false;
let applying=false;
let menuObserver=null;
let lastScopeSignature='';
let openGeometry=null;

function normalize(value){
  const key=String(value||'').trim().toLowerCase().replace(/[ _]+/g,'-');
  return({semisextile:'semi-sextile','semi-sextile':'semi-sextile',semisquare:'octile','semi-square':'octile',sesquisquare:'tri-octile','sesqui-square':'tri-octile',sesquiquadrate:'tri-octile',biquintile:'bi-quintile',inconjunct:'quincunx'})[key]||key;
}
function bActive(){
  try{window.RelphiSkyStartupMode?.syncRoot?.()}catch(_){}
  // The Compare invitation can open an empty B editor before a second sky exists.
  return window.RelphiSkyStartupMode.hasComparisonSky();
}
function activeScopes(){return bActive()?SCOPES.map(scope=>scope.id):['A-A']}
function control(){return document.querySelector('[data-aspect-filter="combined"]')}
function popover(){return document.getElementById('skyChartAspectPopover')}
function relationshipMode(node){
  const explicit=String(node?.dataset?.relationshipMode||'').toUpperCase();
  if(explicit==='A-A'||explicit==='B-B'||explicit==='A-B')return explicit;
  if(explicit==='B-A')return'A-B';
  const left=String(node?.dataset?.leftSky||'').toUpperCase(),right=String(node?.dataset?.rightSky||'').toUpperCase();
  if(left&&right)return left===right?`${left}-${right}`:'A-B';
  const single=String(node?.dataset?.singleSky||'').toUpperCase();
  if(single==='A'||single==='B')return`${single}-${single}`;
  return'A-B';
}
function cells(scope,aspect){
  if(learn())return (aspect==='all'?LEARN_IDS:LEARN_IDS.includes(aspect)?[aspect]:[]).map(id=>['learn',id]);
  const scopes=scope==='all'?activeScopes():activeScopes().includes(scope)?[scope]:[];
  const groupId=String(aspect||'').startsWith('group:')?String(aspect).slice(6):'';
  const aspects=aspect==='all'?IDS:GROUP_MAP.has(groupId)?GROUP_MAP.get(groupId).aspects:IDS.includes(aspect)?[aspect]:[];
  const out=[];
  scopes.forEach(scopeId=>aspects.forEach(aspectId=>out.push([scopeId,aspectId])));
  return out;
}
function cellState(scope,aspect){
  const target=cells(scope,aspect);
  const selected=target.filter(([scopeId,aspectId])=>state[scopeId].has(aspectId)).length;
  return{available:target.length,selected,checked:target.length>0&&selected===target.length,indeterminate:selected>0&&selected<target.length};
}
function setCells(scope,aspect,checked){cells(scope,aspect).forEach(([scopeId,aspectId])=>checked?state[scopeId].add(aspectId):state[scopeId].delete(aspectId))}
function choice(scope,aspect,labelText,summary=false){
  const label=document.createElement('label');
  label.className=`sky-chart-aspect-matrix-choice${summary?' sky-chart-aspect-matrix-choice-summary':''}`;
  const input=document.createElement('input');
  input.type='checkbox';input.dataset.aspectMatrixScope=scope;input.dataset.aspectMatrixAspect=aspect;input.setAttribute('aria-label',labelText);
  const text=document.createElement('span');
  text.textContent=scope==='all'?'All':SCOPES.find(item=>item.id===scope)?.label||scope;
  label.append(input,text);return label;
}
function matrixRow(aspect,labelText,master=false,angle=null){
  const row=document.createElement('div');
  row.className=`sky-chart-aspect-list-item${master?' sky-chart-aspect-list-item-master':''}`;
  row.dataset.aspectMatrixRow=aspect;
  row.dataset.aspectListItem=aspect;
  const label=document.createElement('strong');label.className='sky-chart-aspect-list-label';
  if(Number.isFinite(angle)){
    const degree=document.createElement('span');
    degree.className='sky-chart-aspect-degree';
    degree.setAttribute('aria-hidden','true');
    const value=document.createElement('span');value.className='sky-chart-aspect-degree-value';value.textContent=String(angle);
    const mark=document.createElement('span');mark.className='sky-chart-aspect-degree-mark';mark.textContent='°';
    degree.append(value,mark);
    label.appendChild(degree);
  }
  const name=document.createElement('span');name.className='sky-chart-aspect-name';name.textContent=labelText;label.appendChild(name);
  const choices=document.createElement('div');choices.className='sky-chart-aspect-list-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label',Number.isFinite(angle)?`${labelText}, ${angle} degrees`:labelText);
  const scopes=!learn()&&bActive()?SCOPES:[];
  choices.append(choice('all',aspect,`${labelText}: all relationship scopes`),...scopes.map(scope=>choice(scope.id,aspect,`${labelText}: ${scope.label}`)));
  row.append(label,choices);return row;
}
function signChoice(id){
  const wrap=document.createElement('label');wrap.className='sky-chart-by-sign-choice';
  const input=document.createElement('input');input.type='checkbox';input.dataset.skyBySign=id;
  input.setAttribute('aria-label',id==='all'?'By Sign: all seven aspects':`By Sign: ${id}`);
  wrap.append(input);return wrap;
}
function renderPopover(){
  const body=popover()?.querySelector('.sky-chart-aspect-filter-body');if(!body)return;
  const list=document.createElement('div');list.className='sky-chart-aspect-list sky-chart-aspect-matrix-list';list.dataset.aspectList='matrix';list.dataset.aspectScopeCount=String(!learn()&&bActive()?4:1);
  if(learn()){list.dataset.learnMatrix='true';const step=document.createElement('label');step.className='sky-learn-step-option';step.innerHTML='<input type="checkbox" data-learn-aspect-step-toggle> Step through one aspect at a time';list.append(step,matrixRow('all','All aspects',true));ASPECTS.filter(a=>LEARN_IDS.includes(a.id)).forEach(a=>list.append(matrixRow(a.id,a.label,false,a.angle)));body.replaceChildren(list);window.dispatchEvent(new Event('relphi:sky-aspect-filter-rendered'));return;}
  const header=document.createElement('div');header.className='sky-chart-aspect-list-header';
  const title=document.createElement('strong');title.textContent='Aspect';
  const cols=document.createElement('div');cols.className='sky-chart-aspect-list-header-choices';
  const labels=bActive()?['All','A↔A','B↔B','A↔B']:['Show'];
  labels.forEach(text=>{const span=document.createElement('span');span.textContent=text;cols.appendChild(span)});
  header.append(title,cols);list.append(header,matrixRow('all','All aspects',true));
  const option=document.createElement('label');
  option.className='sky-aspect-inevitable';
  option.title='Include fixed oppositions within each sky in Relationships and Configurations.';
  option.innerHTML='<input type="checkbox" data-aspect-inevitable> Inevitable';
  option.firstElementChild.checked=inevitable;
  list.append(option);
  GROUPS.forEach(group=>{
    const groupRow=matrixRow('group:'+group.id,group.label,true);
    groupRow.classList.add('sky-chart-aspect-category-row');
    groupRow.dataset.aspectCategory=group.id;
    list.appendChild(groupRow);
    group.aspects.forEach(id=>{
      const aspect=ASPECTS.find(item=>item.id===id);
      if(aspect){const row=matrixRow(aspect.id,aspect.label,false,aspect.angle);list.appendChild(row)}
    });
  });
  body.replaceChildren(list);
  window.dispatchEvent(new Event('relphi:sky-aspect-filter-rendered'));
}
function renderClosedSummary(owner){
  const head=owner?.querySelector('.sky-chart-aspect-filter-head');if(!head)return;
  head.querySelector('.sky-chart-aspect-filter-value')?.remove();
  let summary=head.querySelector('.sky-chart-aspect-summary-choices');
  if(!summary){
    summary=document.createElement('div');summary.className='sky-chart-aspect-summary-choices';summary.setAttribute('role','group');summary.setAttribute('aria-label','All aspects by relationship scope');
    const toggle=head.querySelector('[data-aspect-filter-toggle]');head.insertBefore(summary,toggle||null);
  }
  const scopes=!learn()&&bActive()?SCOPES:[];
  const stepping=learn()&&learnStepMode;
  owner.dataset.learnStep=String(stepping);
  const signature=learn()?(stepping?'learn-step':'learn-multi'):String(bActive());if(summary.dataset.compare===signature&&summary.childElementCount)return;summary.dataset.compare=signature;
  if(stepping){
    const previous=document.createElement('button'),next=document.createElement('button'),label=document.createElement('span');
    for(const [button,delta,name] of [[previous,-1,'Previous aspect'],[next,1,'Next aspect']]){button.type='button';button.dataset.learnAspectStep=String(delta);button.setAttribute('aria-label',name);button.title=name;button.innerHTML='<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><use href="'+location.href.split('#')[0]+'#relphi-chevron-'+(delta<0?'left':'right')+'"></use></svg>';button.addEventListener('click',()=>{const current=LEARN_IDS.findIndex(id=>state.learn.has(id));state.learn=new Set([LEARN_IDS[(Math.max(0,current)+delta+LEARN_IDS.length)%LEARN_IDS.length]]);applyMatrix()})}
    label.dataset.learnAspectStepLabel='true';label.setAttribute('aria-live','polite');summary.replaceChildren(previous,label,next);
  }else summary.replaceChildren(choice('all','all','All aspects in all relationship scopes',true),...scopes.map(scope=>choice(scope.id,'all',`All aspects in ${scope.label}`,true)));
}
function updateInputs(){
  document.querySelectorAll('[data-aspect-inevitable]').forEach(input=>{input.checked=inevitable});
  const toggle=popover()?.querySelector('[data-learn-aspect-step-toggle]');if(toggle)toggle.checked=learnStepMode;
  const label=control()?.querySelector('[data-learn-aspect-step-label]');if(label){const current=ASPECTS.find(a=>state.learn.has(a.id)&&LEARN_IDS.includes(a.id));label.textContent=current?current.label+' · '+current.angle+'°':'';}
  document.querySelectorAll('[data-sky-by-sign]').forEach(input=>{
    const id=input.dataset.skyBySign;
    const ids=id==='all'?SIGN_ASPECTS:id.startsWith('group:')?(GROUP_MAP.get(id.slice(6))?.aspects||[]).filter(value=>SIGN_ASPECTS.includes(value)):[id];
    const count=ids.filter(value=>signSelected.has(value)).length;
    input.checked=ids.length>0&&count===ids.length;
    input.indeterminate=count>0&&count<ids.length;
  });
  document.querySelectorAll('[data-aspect-matrix-scope][data-aspect-matrix-aspect]').forEach(input=>{
    const current=cellState(input.dataset.aspectMatrixScope,input.dataset.aspectMatrixAspect);
    input.checked=current.checked;input.indeterminate=current.indeterminate;input.disabled=current.available===0;
  });
}
function updateCount(){
  requestAnimationFrame(()=>{
    const active=new Set(activeScopes());
    const rows=[...document.querySelectorAll('.sky-foundation-relationship-row')].filter(row=>!row.classList.contains('sky-foundation-single-sky-cross-hidden')&&(learn()?row.dataset.learnRelationship==='true':active.has(relationshipMode(row))));
    const shown=rows.filter(row=>!row.hidden&&!row.classList.contains('sky-chart-filter-hidden')&&!row.classList.contains('sky-chart-orb-hidden')&&!row.classList.contains('sky-orb-filter-hidden')&&!row.classList.contains('sky-chart-multiselect-hidden')&&!row.classList.contains('sky-chart-house-multiselect-hidden')&&!row.classList.contains('sky-chart-aspect-multiselect-hidden')&&!row.classList.contains('sky-chart-sign-filter-hidden')&&!row.classList.contains('sky-chart-semantic-hidden')).length;
    const count=document.getElementById('skyFoundationRelationshipCount'),empty=document.getElementById('skyFoundationRelationshipEmpty');
    if(count)count.textContent=`${shown}/${rows.length}`;if(empty)empty.hidden=shown!==0;
  });
}
function visible(node,scopes){if(!learn()&&!allows(node))return false;if(learn()&&(node?.dataset?.learnRelationship==='true'||node?.dataset?.learnRelation==='true'))return state.learn.has(normalize(node.dataset.aspect));const mode=relationshipMode(node);if(!scopes.includes(mode))return false;if(!learn()&&fixedOpposition(node))return inevitable;if(!state[mode]?.size)return false;const aspect=normalize(node?.dataset?.aspect||'');if(node?.dataset?.bySignOnly==='true')return false;if(!aspect)return true;const anySelected=scopes.some(scope=>state[scope]?.size>0);if(!anySelected)return false;if(node.matches('[data-layer="aspects"]>.sky-foundation-aspect')&&window.RelphiAspectConfigurations?.participates?.(node))return true;return!!state[mode]?.has(aspect)}
let lastAnnouncedMatrix='';
function applyMatrix({announce=true}={}){
  applying=true;
  const activeScopesForRender=activeScopes();
  // Native Aspects tiles obey the matrix; embedded Configuration constituents belong to their configuration.
  document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row,[data-layer="aspects"]>.sky-foundation-aspect').forEach(node=>node.classList.toggle('sky-chart-aspect-multiselect-hidden',!visible(node,activeScopesForRender)));
  renderClosedSummary(control());updateInputs();
  const matrix=Object.fromEntries(SCOPES.map(scope=>[scope.id,IDS.filter(id=>state[scope.id].has(id))]));
  try{window.RelphiSkyWorkingStorage.setItem(STORAGE_KEY,JSON.stringify({...matrix,learn:[...state.learn],learnStep:learnStepMode,inevitable,degreePreferenceExplicit}))}catch(_){}
  const active=new Set(activeScopes());
  const scopes=SCOPES.filter(scope=>active.has(scope.id)&&(state[scope.id].size>0||(inevitable&&scope.id!=='A-B'))).map(scope=>scope.id);
  const selected=IDS.filter(id=>SCOPES.some(scope=>active.has(scope.id)&&state[scope.id].has(id)));
  document.documentElement.dataset.skyAspectMatrix='ready';
  document.documentElement.dataset.skyAspectMultiselect='ready';
  document.documentElement.dataset.skyAspectSelection=`${selected.length}/${IDS.length}`;
  document.documentElement.dataset.skyRelationshipScopeSelection=scopes.join(',');
  updateCount();
  const signature=JSON.stringify({selected,scopes,matrix,inevitable,learn:[...state.learn].sort()});
  if(announce&&signature!==lastAnnouncedMatrix){lastAnnouncedMatrix=signature;window.dispatchEvent(new CustomEvent('relphi:sky-aspect-multiselect-changed',{detail:{selected,scopes,matrix}}));}
  window.dispatchEvent(new CustomEvent('relphi:sky-aspect-visibility-applied',{detail:{selected,scopes,matrix}}));
  applying=false;
}
function positionPopover({reset=false}={}){
  const owner=control(),menu=popover(),head=owner?.querySelector('.sky-chart-aspect-filter-head');
  if(!owner?.classList.contains('is-open')||!menu?.classList.contains('is-portaled')||menu.hidden||!head){openGeometry=null;return}
  if(reset||!openGeometry){
    const rect=head.getBoundingClientRect(),margin=10;
    const measuredWidth=menu.getBoundingClientRect().width;
    const width=measuredWidth>0?measuredWidth:Math.min(400,Math.max(0,window.innerWidth-margin*2));
    const left=Math.min(window.innerWidth-width-margin,Math.max(margin,rect.left+rect.width/2-width/2));
    const below=window.innerHeight-rect.bottom-margin,above=rect.top-margin,maxHeight=Math.max(220,Math.min(520,Math.max(below,above)));
    const top=below<260&&above>below?Math.max(margin,rect.top-maxHeight-6):Math.min(window.innerHeight-maxHeight-margin,rect.bottom+6);
    openGeometry={left,top:Math.max(margin,top),maxHeight};
  }
  menu.style.setProperty('--sky-aspect-popover-left',`${openGeometry.left}px`);
  menu.style.setProperty('--sky-aspect-popover-top',`${openGeometry.top}px`);
  menu.style.setProperty('--sky-aspect-popover-max-height',`${openGeometry.maxHeight}px`);
}
function ensureMenuObserver(){
  const menu=popover();if(!menu||menu.dataset.aspectMatrixObserved==='true')return;
  menu.dataset.aspectMatrixObserved='true';menuObserver?.disconnect();menuObserver=new MutationObserver(()=>requestAnimationFrame(positionPopover));menuObserver.observe(menu,{attributes:true,attributeFilter:['class','hidden']});
}
function ensureUI(){
  const owner=control();if(!owner)return false;
  renderClosedSummary(owner);if(!popover()?.querySelector('[data-aspect-list="matrix"]'))renderPopover();ensureMenuObserver();updateInputs();return true;
}
function setInevitable(enabled){
  const next=enabled===true;
  if(next===inevitable)return;
  inevitable=next;
  if(!inevitable){
    const row=window.RelphiInlineRelationship?.selected?.();
    if(row&&!allows(row))window.RelphiInlineRelationship.collapse();
  }
  applyMatrix();
  window.dispatchEvent(new Event('relphi:sky-inevitable-changed'));
}
function handleChange(event){
  if(event.target.matches?.('[data-aspect-inevitable]')){
    setInevitable(event.target.checked);
    return;
  }
  const toggle=event.target.closest?.('[data-learn-aspect-step-toggle]');if(toggle&&learn()){learnStepMode=toggle.checked;if(learnStepMode)state.learn=new Set([LEARN_IDS.find(id=>state.learn.has(id))||LEARN_IDS[0]]);applyMatrix();return;}
  const input=event.target.closest?.('[data-aspect-matrix-scope][data-aspect-matrix-aspect]');if(!input)return;
  if(learn()&&learnStepMode){learnStepMode=false;}
  if(!learn())degreePreferenceExplicit=true;
  setCells(input.dataset.aspectMatrixScope,input.dataset.aspectMatrixAspect,input.checked);applyMatrix();
}
// Editor transactions guard sky data, not the visibility of freshly rendered native aspects.
function refresh(){queued=false;const scopeSignature=learn()?'learn':bActive()?'A+B':'A',scopeChanged=scopeSignature!==lastScopeSignature;lastScopeSignature=scopeSignature;if(!ensureUI()){applyMatrix({announce:false});return}if(scopeChanged)renderPopover();renderClosedSummary(control());updateInputs();applyMatrix({announce:false});positionPopover()}
function schedule(){if(queued||applying)return;queued=true;requestAnimationFrame(refresh)}
function handleLegacyAspectPass(event){
  if(event.detail?.matrix)return;
  schedule();
}
function start(){
  schedule();document.addEventListener('change',handleChange);
  ['relphi:sky-where-when-edit-state-changed','relphi:sky-where-when-committed','relphi:sky-experience-changed','relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready','relphi:sky-intrasky-relationships-ready','relphi:sky-intrasky-b-relationships-ready','relphi:sky-single-sky-aspects-rendered','relphi:sky-placement-multiselect-changed','relphi:sky-house-multiselect-changed','relphi:sky-b-removed','relphi:sky-b-restored','relphi:sky-configuration-selection-changed','relphi:sky-configurations-detected'].forEach(name=>window.addEventListener(name,schedule));
  window.addEventListener('relphi:sky-aspect-multiselect-changed',handleLegacyAspectPass);
  window.addEventListener('storage',event=>{if(!event.key||event.key==='relphiSkyChartA'||event.key==='relphiSkyChartB')schedule()});
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-sky-b-present','data-sky-b-editing','data-sky-last-mode']});
  document.addEventListener('click',event=>{if(event.target.closest?.('[data-aspect-filter-toggle],[data-aspect-filter-value]'))requestAnimationFrame(()=>positionPopover({reset:true}))});
  window.addEventListener('resize',()=>positionPopover({reset:true}));window.addEventListener('scroll',positionPopover,true);window.visualViewport?.addEventListener('resize',()=>positionPopover({reset:true}));
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();