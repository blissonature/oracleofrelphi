// Compound aspect configuration detector and Configurations tab controls.
// Detection is driven by the full relationship pool inside the active Harmonic Window,
// not by the current simple-aspect visibility choices.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyAspectConfigurationsV1)return;
window.__relphiSkyAspectConfigurationsV1=true;

const SIMPLE_GROUPS=Object.freeze([
  {id:'major',label:'Major',aspects:['conjunction','opposition','trine','square','sextile']},
  {id:'minor',label:'Minor',aspects:['semi-sextile','octile','tri-octile','quincunx']},
  {id:'harmonic',label:'Harmonic',aspects:['quintile','bi-quintile']}
]);
const TYPES=Object.freeze([
  {id:'grand-trine',label:'Grand Trine',vertices:3},
  {id:'kite',label:'Kite',vertices:4},
  {id:'yod',label:'Yod / Finger of God',vertices:3},
  {id:'mystic-rectangle',label:'Mystic Rectangle',vertices:4},
  {id:'t-square',label:'T-Square',vertices:3},
  {id:'grand-cross',label:'Grand Cross / Grand Square',vertices:4},
  {id:'minor-grand-trine',label:'Minor Grand Trine',vertices:3},
  {id:'grand-sextile',label:'Grand Sextile / Star of David',vertices:6},
  {id:'cradle',label:'Cradle',vertices:4},
  {id:'thors-hammer',label:"Thor's Hammer / Fist of God",vertices:3}
]);
const TYPE_MAP=new Map(TYPES.map(type=>[type.id,type]));
const TYPE_IDS=Object.freeze(TYPES.map(type=>type.id));
const SCOPES=Object.freeze([
  {id:'A-A',label:'A↔A'},
  {id:'B-B',label:'B↔B'},
  {id:'A-B',label:'A↔B'}
]);
const PLACEMENT_SYMBOLS=Object.freeze({sun:'☉',moon:'☽',mercury:'☿',venus:'♀',mars:'♂',jupiter:'♃',saturn:'♄',uranus:'♅',neptune:'♆',pluto:'♇',chiron:'⚷','north-node':'☊','south-node':'☋',lilith:'⚸','part-of-fortune':'⊗',vertex:'Vx','anti-vertex':'AVx',asc:'Asc',dsc:'Dsc',mc:'MC',ic:'IC'});
const RESULT_PANEL_ID='skyFoundationConfigurations';
const RESULT_KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
const RESULT_COLORS={A:'#c9211e',B:'#2462d0'};
const RESULT_ASPECT_COLORS=Object.freeze({conjunction:'#e53935','semi-sextile':'#7c9b49',octile:'#b86d43',sextile:'#d3b727',quintile:'#8b6cc2',square:'#d6534d',trine:'#4e9e69','tri-octile':'#9f5944','bi-quintile':'#7655aa',quincunx:'#4b8e88',opposition:'#5961c8'});
const RESULT_ALIASES=Object.freeze({rising:'asc',ascendant:'asc',ac:'asc',descendant:'dsc',dc:'dsc',midheaven:'mc','imum coeli':'ic',imumcoeli:'ic',vx:'vertex','anti vertex':'anti-vertex','anti-vertex':'anti-vertex',antivertex:'anti-vertex',avx:'anti-vertex','north node':'north-node',node:'north-node','true node':'north-node','south node':'south-node',fortune:'part-of-fortune','part of fortune':'part-of-fortune',pof:'part-of-fortune'});
const CONFIG_STRUCTURE=Object.freeze({
  'grand-trine':'three trines forming a closed triangle',
  kite:'a grand trine extended by an opposition and two sextiles',
  yod:'two quincunxes converging on an apex from a sextile base',
  'mystic-rectangle':'two oppositions linked by two trines and two sextiles',
  't-square':'an opposition whose ends both square a third placement',
  'grand-cross':'two oppositions joined by four squares',
  'minor-grand-trine':'one trine feeding a third placement through two sextiles',
  'grand-sextile':'six placements linked by six sextiles, six trines, and three oppositions',
  cradle:'an opposition supported by two trines and three sextiles',
  'thors-hammer':'one square whose ends converge on an apex through two tri-octiles'
});
const CONFIG_INTERPRETATION=Object.freeze({
  'grand-trine':'A self-reinforcing circuit of easy exchange. Energy moves readily among all three points, making the pattern coherent and available without much friction.',
  kite:'A flowing grand-trine circuit given direction by an opposition. The opposing point creates a channel through which the otherwise self-contained ease can become purposeful.',
  yod:'Two different adjustment demands converge on one apex. The structure repeatedly redirects attention toward the apex, where incompatible conditions must be translated into one response.',
  'mystic-rectangle':'Two polarities are held inside a network of trines and sextiles. The tensions remain visible, but the surrounding connections give the system several routes for exchange and integration.',
  't-square':'A polarity discharges through a third point. The apex carries concentrated pressure and becomes the place where the opposition demands action, adaptation, or development.',
  'grand-cross':'Two oppositions lock into four squares. Pressure is distributed across four points, creating a highly activated structure that continually forces movement among competing demands.',
  'minor-grand-trine':'A trine feeds a third point through two sextiles. Existing ease becomes usable through participation, giving the pattern a practical outlet rather than a closed circuit.',
  'grand-sextile':'Six points form an unusually dense network of cooperative links and polarities. The configuration offers many routes for exchange while still preserving three opposing axes.',
  cradle:'An opposition is held inside a supportive web of trines and sextiles. The polarity remains central, but several low-resistance pathways help carry and distribute it.',
  'thors-hammer':'A square concentrates its friction through two tri-octiles onto an apex. The apex becomes the pressure point where accumulated tension is forced into a sharper redirection.'
});
const CONFIG_PLACEMENT_MEANING=Object.freeze({
  sun:'identity and conscious purpose',
  moon:'feeling, instinct, memory, and emotional need',
  mercury:'thought, perception, language, and communication',
  venus:'values, attraction, affection, pleasure, and relating',
  mars:'drive, assertion, desire, conflict, and action',
  jupiter:'growth, confidence, meaning, opportunity, and expansion',
  saturn:'structure, limits, responsibility, time, and commitment',
  uranus:'freedom, disruption, originality, awakening, and change',
  neptune:'imagination, sensitivity, surrender, ideals, and vision',
  pluto:'power, depth, compulsion, elimination, and transformation',
  chiron:'wounding, healing intelligence, and the capacity to guide healing',
  asc:'the way experience is entered and immediately embodied',
  dsc:'the way the other is met in relationship and encounter',
  mc:'public direction, vocation, visibility, and the role being grown toward',
  ic:'roots, home, private foundations, and inherited belonging',
  'north-node':'growth through unfamiliar experience and developing capacity',
  'south-node':'familiar patterns, inherited capacity, and the known path',
  lilith:'instinctive autonomy, refusal, exile, and uncompromised desire',
  'part-of-fortune':'the meeting place of body, feeling, circumstance, and ease',
  vertex:'encounters that feel consequential or outside ordinary control',
  'anti-vertex':'what becomes accessible through the back door'
});
let openConfigurationTile=null;

function resultNorm(value){return((Number(value)%360)+360)%360}
function resultSource(payload){const source=[payload?.placements,payload?.positions,payload?.points,payload?.bodies].find(value=>value&&typeof value==='object')||payload||{};return Array.isArray(source)?source.map((item,index)=>[String(item?.name||item?.id||index),item]):Object.entries(source)}
// Keep only the most recent parsed payload per sky. Always read the current storage value.
const resultPayloads=new Map();
function resultRead(slot){
  try{
    const raw=window.RelphiSkyWorkingStorage.getItem(RESULT_KEYS[slot])||'null';
    const previous=resultPayloads.get(slot);
    if(previous?.raw===raw)return previous.value;
    const value=JSON.parse(raw);
    resultPayloads.set(slot,{raw,value});
    return value;
  }catch(_){return null}
}
function resultLongitude(item){if(Number.isFinite(Number(item?.longitude)))return resultNorm(item.longitude);const signs=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'],sign=signs.indexOf(String(item?.sign||item?.zodiac||'').trim().toLowerCase());return sign<0?NaN:resultNorm(sign*30+Number(item?.degree||item?.degrees||0)+Number(item?.minute||item?.minutes||0)/60+Number(item?.second||item?.seconds||0)/3600)}
function resultCanonical(key,item){const registry=window.RelphiGlyphRegistry;for(const candidate of[item?.glyphId,item?.id,item?.name,item?.label,item?.body,item?.planet,item?.point,key]){if(!candidate)continue;const raw=String(candidate).trim(),alias=RESULT_ALIASES[raw.toLowerCase()]||raw,entry=registry?.resolve?.(alias)||registry?.get?.(alias);if(entry)return entry.id}return''}
function resultHouseFor(sky,id,item){
  const direct=Number(item?.house??item?.houseNumber??item?.house_number);
  if(Number.isFinite(direct)&&direct>=1&&direct<=12)return Math.trunc(direct);
  for(const row of document.querySelectorAll('.sky-foundation-relationship-row')){
    const leftSky=String(row.dataset.leftSky||'').toUpperCase(),rightSky=String(row.dataset.rightSky||'').toUpperCase();
    const leftId=String(row.dataset.leftPlacement||''),rightId=String(row.dataset.rightPlacement||'');
    if(leftSky===sky&&leftId===id){const h=Number(row.dataset.leftHouse);if(Number.isFinite(h)&&h>=1&&h<=12)return Math.trunc(h)}
    if(rightSky===sky&&rightId===id){const h=Number(row.dataset.rightHouse);if(Number.isFinite(h)&&h>=1&&h<=12)return Math.trunc(h)}
  }
  return null;
}
function learnMode(){return window.RelphiSkyStartupMode?.usesSignAspects?.()===true}
function learnAngleMode(){const startup=window.RelphiSkyStartupMode;return startup?.readMode?.()==='learn'&&startup.readLearnRelationshipMode?.()==='angles'}
function learnVertex(key){return String(key).startsWith('S:')}
function configurationExactness(pattern){
  if(signPattern(pattern)||!Number.isFinite(pattern.maxPhase))return '';
  const model=window.RelphiHarmonicOrb;
  if(model.mode==='harmonic')return 'max phase '+pattern.maxPhase.toFixed(2)+'°';
  // Each edge has its own fundamental order. Convert before taking the maximum.
  const orbs=pattern.edges.map(edge=>edge.phase/model.byId(edge.aspect).harmonic);
  const minutes=Math.round(Math.max(...orbs)*60);
  return 'max orb '+Math.floor(minutes/60)+'°'+String(minutes%60).padStart(2,'0')+'′';
}
function signPattern(pattern){return pattern.vertices.every(learnVertex)&&!learnAngleMode()}
function learnSignRecord(id){if(learnAngleMode()){const record=window.RelphiSkyStartupMode.readLearnAngleRecords().find(item=>item.id===id);return record?{...record,sky:'S',label:placementLabel(id)}:null}const sign=CONFIG_SIGN_NAMES.findIndex(name=>name.toLowerCase()===id);if(sign<0)return null;return {sky:'S',id,value:sign*30+15,sign,house:window.RelphiSkyStartupMode.readLearnHouse(sign*30+15),label:placementLabel(id)};}
function resultVertexRecord(key){
  const [sky,id]=String(key||'').split(':');if(sky==='S')return learnSignRecord(id);if(!RESULT_KEYS[sky]||!id)return null;
  for(const [sourceKey,item] of resultSource(resultRead(sky))){if(!item||typeof item!=='object'||Array.isArray(item))continue;const canonical=resultCanonical(sourceKey,item);if(canonical!==id)continue;const value=resultLongitude(item);if(Number.isFinite(value)){const sign=Math.floor(resultNorm(value)/30),house=resultHouseFor(sky,id,item);return{sky,id,value,sign,house,label:placementLabel(id)}}}
  return null;
}
function resultSignColor(index){return window.RelphiRelationshipGlyphTemplates.signColor(index)}
function resultHouseColor(house){
  const colors=window.RelphiHouseMedallion?.colors;
  const n=Math.trunc(Number(house));return n>=1&&n<=12&&Array.isArray(colors)&&colors.length>=12?colors[n-1]:'#777';
}
function resultPoint(value,radius=47){const angle=(resultNorm(value)-180)*Math.PI/180;return{x:60+radius*Math.cos(angle),y:60+radius*Math.sin(angle)}}
function placementLabel(id){return PLACEMENT_SYMBOLS[id]||window.RelphiGlyphRegistry?.get?.(id)?.fallback||String(id||'').replace(/-/g,' ')}
function placementWord(id){const entry=window.RelphiGlyphRegistry?.get?.(id)||window.RelphiGlyphRegistry?.resolve?.(id);return entry?.name||String(id||'').replace(/-/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase())}
function vertexLabel(key){const [sky,id]=String(key||'').split(':');return{sky,id,label:placementLabel(id)}}
function patternScopeLabel(pattern){const scope=patternScope(pattern);return scope==='signs'?(learnAngleMode()?'By angle':'By sign'):window.RelphiSkyStartupMode.scopeTitle(SCOPES.find(item=>item.id===scope)?.label||scope)}
function structureText(pattern){return CONFIG_STRUCTURE[pattern.type]||'a compound aspect pattern'}
function configurationFunction(key){
  const item=vertexLabel(key),meaning=CONFIG_PLACEMENT_MEANING[item.id]||'this function';
  return{...item,meaning,name:item.label};
}
function joinedFunctions(keys){
  const items=keys.map(configurationFunction);
  if(items.length===1)return items[0].meaning;
  if(items.length===2)return items[0].meaning+' and '+items[1].meaning;
  return items.slice(0,-1).map(item=>item.meaning).join(', ')+', and '+items.at(-1).meaning;
}
function configurationRoleDescription(key){
  const info=configurationFunction(key),record=resultVertexRecord(key);
  const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const sign=record&&Number.isInteger(record.sign)?signs[record.sign]:null;
  const house=record?.house;
  return window.RelphiSkyStartupMode.placementPrefix(info.sky)+placementWord(info.id)+(sign?' in '+sign:'')+(house?' (house '+house+')':'')+' ('+info.meaning+')';
}
function configurationEdgePairs(pattern,aspect){
  return pattern.edges.filter(edge=>edge.aspect===aspect).map(edge=>[edge.left,edge.right]);
}
function configurationOppositionText(pattern){
  const pairs=configurationEdgePairs(pattern,'opposition');
  return pairs.length?pairs.map(pair=>configurationRoleDescription(pair[0])+' opposite '+configurationRoleDescription(pair[1])).join('; '):'';
}
function configurationApex(pattern,aspects){
  if(pattern.apex&&pattern.vertices.includes(pattern.apex))return pattern.apex;
  const counts=new Map(pattern.vertices.map(key=>[key,0]));
  pattern.edges.filter(edge=>aspects.includes(edge.aspect)).forEach(edge=>{
    counts.set(edge.left,(counts.get(edge.left)||0)+1);
    counts.set(edge.right,(counts.get(edge.right)||0)+1);
  });
  const matches=[...counts].filter(([,count])=>count===2);
  return matches.length===1?matches[0][0]:null;
}
const CONFIG_SIGN_TONE=Object.freeze(['assertive and immediate','steady and embodied','curious and conversational','protective and attached','expressive and visible','discerning and practical','reciprocal and comparative','intense and investigative','exploratory and principled','disciplined and accountable','independent and collective','permeable and imaginative']);
const CONFIG_HOUSE_FIELD=Object.freeze(['','identity and personal initiative','resources and self-worth','communication and immediate surroundings','home and private foundations','creative expression and pleasure','work, habits, and service','partnership and negotiation','shared resources and intimate commitments','learning and worldview','public role and responsibility','community, friendship, and belonging','solitude, retreat, and the unseen']);
const CONFIG_SIGN_NAMES=Object.freeze(['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces']);
function configurationRecord(key){
  const record=resultVertexRecord(key),item=vertexLabel(key);
  if(!record)return{...item,meaning:CONFIG_PLACEMENT_MEANING[item.id]||'its role'};
  const raw=resultSource(resultRead(record.sky)).find(([sourceKey,value])=>value&&typeof value==='object'&&resultCanonical(sourceKey,value)===record.id)?.[1];
  const retrograde=raw?.retrograde===true||raw?.isRetrograde===true||String(raw?.motion||'').toLowerCase()==='retrograde';
  return{...record,name:placementWord(record.id),meaning:CONFIG_PLACEMENT_MEANING[record.id]||'its role',retrograde};
}
function learnInterpretation(pattern){
  const records=pattern.vertices.map(resultVertexRecord).filter(Boolean),first=records[0];
  if(learnAngleMode()){const phase=Number(pattern.maxPhase);return (pattern.type==='grand-cross'?'The Ascendant–Descendant and m.c.–i.c. axes form two oppositions and four squares.':'The four chart angles form this pattern.')+(window.RelphiHarmonicOrb.mode!=='harmonic'?' '+configurationExactness(pattern)+'.':Number.isFinite(phase)?' It requires a Harmonic Window of at least '+Number(phase.toFixed(4))+'°.':'')+' '+records.map(r=>r.name+' · '+CONFIG_SIGN_NAMES[r.sign]+' (H'+r.house+')').join(' · ')+'.';}
  const elements=['Fire','Earth','Air','Water'],modalities=['Cardinal','Fixed','Mutable'];
  const principle=pattern.type==='grand-trine'?elements[first.sign%4]+' signs form an elemental triangle.':pattern.type==='grand-cross'?modalities[first.sign%3]+' signs form a square of modality.':pattern.type==='grand-sextile'?(first.sign%2===0?'Fire and Air':'Earth and Water')+' signs share a polarity and form two interlocking grand trines.':CONFIG_INTERPRETATION[pattern.type]||'';
  const apex=pattern.apex?resultVertexRecord(pattern.apex):null;
  return principle+(apex?' Apex: '+CONFIG_SIGN_NAMES[apex.sign]+'.':'')+' With the current Ascendant: '+records.map(r=>CONFIG_SIGN_NAMES[r.sign]+' (H'+r.house+')').join(' · ')+'.';
}
function interpretationText(pattern){
  if(pattern.vertices.every(learnVertex))return learnInterpretation(pattern);
  const records=new Map(pattern.vertices.map(k=>[k,configurationRecord(k)]));
  const compare=new Set([...records.values()].map(r=>r.sky)).size>1;
  const label=k=>{
    const r=records.get(k);
    return (compare?'Sky '+r.sky+' ':'')+(r.name||placementWord(r.id))+(r.retrograde?' ℞':'');
  };
  const need=k=>records.get(k).meaning.split(/,| and /)[0];
  const describe=k=>label(k)+' ('+need(k)+')';
  const axes=configurationEdgePairs(pattern,'opposition');
  const apex=configurationApex(pattern,({'t-square':['square'],yod:['quincunx'],'thors-hammer':['tri-octile'],'minor-grand-trine':['sextile']})[pattern.type]||[]);
  const join=keys=>new Intl.ListFormat('en').format(keys.map(describe));
  if(apex&&pattern.vertices.length===3){
    const base=pattern.vertices.filter(k=>k!==apex);
    const field=CONFIG_HOUSE_FIELD[records.get(apex).house];
    const outlet=describe(apex)+(field?' in matters of '+field:'');
    if(pattern.type==='t-square')return 'The tension between '+join(base)+' calls for a response through '+outlet+'.';
    if(pattern.type==='yod')return join(base)+' can work together, yet each calls for a different adjustment through '+outlet+'.';
    if(pattern.type==='minor-grand-trine')return 'The ease between '+join(base)+' finds a practical outlet through '+outlet+'.';
    if(pattern.type==='thors-hammer')return 'Friction between '+join(base)+' concentrates pressure on '+outlet+'.';
  }
  if(pattern.type==='grand-trine')return join(pattern.vertices)+' reinforce one another so readily that their shared strengths may go unnoticed.';
  if(axes.length===1){
    const rest=pattern.vertices.filter(k=>!axes[0].includes(k));
    return 'The pull between '+join(axes[0])+' gives direction to the support available through '+join(rest)+'.';
  }
  if(axes.length>1){
    const tensions=axes.map(([a,b])=>describe(a)+' versus '+describe(b));
    return (pattern.type==='grand-cross'?'Each tension puts pressure on the others. ':'The supportive links offer ways to balance competing needs. ')+tensions.join(' · ')+'.';
  }
  return CONFIG_INTERPRETATION[pattern.type]||structureText(pattern);
}
function miniConfigurationMarkup(pattern,{compact=false,interactive=true}={}){
  const records=new Map(pattern.vertices.map(key=>[key,resultVertexRecord(key)]).filter(([,record])=>record));
  const lines=pattern.edges.map(edge=>{
    const left=records.get(edge.left),right=records.get(edge.right);if(!left||!right)return'';
    const a=resultPoint(left.value),b=resultPoint(right.value),stroke=RESULT_ASPECT_COLORS[edge.aspect]||'#777';
    return'<line x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'" class="sky-configuration-mini-aspect" data-aspect="'+edge.aspect+'" style="stroke:'+stroke+'"/>';
  }).join('');
  const radii=[...records.values()].map(record=>{const p=resultPoint(record.value),color=record.sky==='S'?resultSignColor(record.sign):RESULT_COLORS[record.sky]||'#777';return'<line x1="60" y1="60" x2="'+p.x+'" y2="'+p.y+'" class="sky-configuration-mini-radius" style="stroke:'+color+'"/>'}).join('');
  const classes='sky-configuration-mini-wheel'+(compact?' is-compact':'');
  const attrs=interactive?' role="button" tabindex="0" aria-label="Configuration diagram"':' aria-hidden="true"';

  // Preserve the compact data-derived thumbnail exactly as designed before
  // inscribed glyph experiments: colored sky vertices with A/B labels.
  if(compact){
    const points=[...records.values()].map(record=>{
      const p=resultPoint(record.value),color=record.sky==='S'?resultSignColor(record.sign):RESULT_COLORS[record.sky]||'#777';
      if(record.sky==='S')return'<g class="sky-configuration-mini-point"><circle cx="'+p.x+'" cy="'+p.y+'" r="4.7" style="fill:'+color+';stroke:#fffdf8"/></g>';
      return'<g class="sky-configuration-mini-point" data-sky="'+record.sky+'"><circle cx="'+p.x+'" cy="'+p.y+'" r="4.7" style="fill:'+color+';stroke:'+color+'"/><text x="'+p.x+'" y="'+(p.y+.4)+'" text-anchor="middle" dominant-baseline="middle">'+record.sky+'</text></g>';
    }).join('');
    return'<div class="'+classes+'"'+attrs+'><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="47" class="sky-configuration-mini-ring"/>'+radii+lines+points+'</svg></div>';
  }

  // Expanded diagrams keep geometry in the 120×120 SVG, but canonical
  // inscribed vertices live in screen space so wheel scaling cannot alter them.
  const vertices=[...records.values()].map(record=>{
    const p=resultPoint(record.value),left=(p.x/120*100).toFixed(4),top=(p.y/120*100).toFixed(4);
    return'<span class="sky-configuration-vertex-host" data-canonical-placement="'+record.id+'" data-sky="'+record.sky+'" data-sign="'+record.sign+'" style="left:'+left+'%;top:'+top+'%"></span>';
  }).join('');
  return'<div class="'+classes+'"'+attrs+'><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="47" class="sky-configuration-mini-ring"/>'+radii+lines+'</svg><span class="sky-configuration-vertex-layer">'+vertices+'</span></div>';
}

async function paintConfigurationMiniGlyphs(root){
  if(!root)return;
  const templates=window.RelphiRelationshipGlyphTemplates;
  if(!templates?.clone)return;
  const colors=templates.colors||RESULT_COLORS;
  for(const host of root.querySelectorAll('.sky-configuration-vertex-host[data-canonical-placement]')){
    if(host.dataset.canonicalGlyphReady==='true')continue;
    const id=String(host.dataset.canonicalPlacement||''),sky=String(host.dataset.sky||'A').toUpperCase(),color=sky==='S'?resultSignColor(learnSignRecord(id)?.sign):colors?.[sky]||RESULT_COLORS[sky]||RESULT_COLORS.A;
    if(!id)continue;
    let glyph=null;
    try{glyph=await templates.clone(id,color)}catch(error){console.error('[Sky Chart] Relationship canonical glyph clone failed:',id,error)}
    if(!glyph)continue;
    // Relationships already owns the canonical master framing and exact display scale.
    // For Configuration vertices, reveal the canonical inscription circle that the
    // Relationships presentation intentionally hides. Do not refit or rescale the art.
    glyph.querySelectorAll('.relphi-glyph-bubble>circle').forEach(circle=>{
      circle.style.opacity='1';
      circle.removeAttribute('aria-hidden');
    });
    glyph.dataset.configurationInscribedClone='true';
    host.replaceChildren(glyph);
    host.dataset.canonicalGlyphReady='true';
  }
}
function aspectColorRail(pattern){
  const seen=[];
  pattern.edges.forEach(edge=>{const color=RESULT_ASPECT_COLORS[edge.aspect]||'#777';if(!seen.some(item=>item.aspect===edge.aspect))seen.push({aspect:edge.aspect,color})});
  return'<span class="sky-configuration-result-color-rail" aria-hidden="true">'+seen.map(item=>'<i data-aspect="'+item.aspect+'" style="background:'+item.color+'"></i>').join('')+'</span>';
}
function ensureResultsPanel(){
  const results=document.getElementById('skyFoundationResults');if(!results)return null;
  let panel=document.getElementById(RESULT_PANEL_ID);
  if(!panel){panel=document.createElement('section');panel.id=RESULT_PANEL_ID;panel.className='sky-configuration-results-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','skyResultsConfigurationsTab');panel.innerHTML='<header class="sky-configuration-results-heading"><h2>Configurations</h2><span class="sky-configuration-results-actions"><span class="sky-configuration-results-count" aria-live="polite"></span><button type="button" class="sky-configuration-copy-button">Copy</button><button type="button" class="sky-configuration-download-button" aria-label="Download visible configurations as PNG" title="Download visible configurations as PNG"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v11m0 0-4-4m4 4 4-4M5 15v4h14v-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span></header><details class="sky-configuration-selector"><summary>Select configurations</summary><div class="sky-configuration-selector-body"></div></details><div class="sky-configuration-results-grid"></div><button type="button" class="sky-foundation-harmonic-show-more sky-configuration-inevitable-helper" hidden></button><button type="button" class="sky-foundation-harmonic-show-more sky-configuration-harmonic-show-more" data-configuration-harmonic-show-more hidden></button>'}
  if(panel.parentElement!==results)results.appendChild(panel);
  return panel;
}
function clearPatternHighlight(){
  document.querySelectorAll('.sky-foundation-relationship-row.is-configuration-result-peer').forEach(row=>row.classList.remove('is-configuration-result-peer'));
  document.querySelectorAll('.sky-chart-configuration-line.is-configuration-result-line').forEach(line=>line.classList.remove('is-configuration-result-line'));
  document.querySelector('[data-layer="configurations"]')?.classList.remove('is-result-focus');
  const wheel=document.querySelector('#skyFoundationWheelMount>.sky-foundation-wheel');
  if(wheel)delete wheel.dataset.configurationFocus;
  wheel?.classList.remove('has-configuration-result-focus');
  wheel?.querySelectorAll('.is-configuration-result-kept').forEach(node=>node.classList.remove('is-configuration-result-kept'));
}
function highlightPattern(pattern){
  clearPatternHighlight();if(!pattern)return;
  const expanded=window.RelphiInlineRelationship?.selected?.();
  const narrowed=expanded?.isConnected&&expanded.classList.contains('is-inline-expanded')&&expanded.closest('.sky-configuration-result-tile')===openConfigurationTile&&openConfigurationTile.__configurationSelectedPattern?.key===pattern.key;
  const edges=narrowed?pattern.edges.filter(edge=>edgeNodeKey(edge)===relationNodeKey(expanded)):pattern.edges;
  const vertices=narrowed?[...new Set(edges.flatMap(edge=>[edge.left,edge.right]))]:pattern.vertices;
  const keys=new Set(edges.map(edge=>edgeNodeKey(edge)));
  const placements=new Set(),houses=new Set(),signs=new Set();
  if(pattern.vertices.every(learnVertex))vertices.map(resultVertexRecord).filter(Boolean).forEach(record=>{signs.add(String(record.sign));houses.add('A:'+record.house)});
  edges.forEach(edge=>{
    const row=edge?.row;if(!row)return;

    if(pattern.vertices.every(learnVertex))return;
    [['left','leftSky','leftPlacement','leftHouse','leftSign'],['right','rightSky','rightPlacement','rightHouse','rightSign']].forEach(([,skyKey,placementKey,houseKey,signKey])=>{
      const sky=String(row.dataset[skyKey]||'').toUpperCase(),placement=String(row.dataset[placementKey]||''),house=String(row.dataset[houseKey]||''),sign=String(row.dataset[signKey]||'');
      if((sky==='A'||sky==='B')&&placement)placements.add(sky+':'+placement);
      if((sky==='A'||sky==='B')&&house)houses.add(sky+':'+house);
      if(sign!=='')signs.add(sign);
    });
  });
  document.querySelectorAll('.sky-foundation-relationship-row').forEach(row=>{if(keys.has(relationNodeKey(row)))row.classList.add('is-configuration-result-peer')});
  const layer=document.querySelector('[data-layer="configurations"]');layer?.classList.add('is-result-focus');
  layer?.querySelectorAll('.sky-chart-configuration-line').forEach(line=>line.classList.toggle('is-configuration-result-line',keys.has(String(line.dataset.configurationKey||''))));
  const wheel=document.querySelector('#skyFoundationWheelMount>.sky-foundation-wheel');if(!wheel)return;
  wheel.dataset.configurationFocus=pattern.key;
  wheel.classList.add('has-configuration-result-focus');
  wheel.querySelectorAll('[data-layer="aspects"] .sky-foundation-aspect[data-relation-index]').forEach(node=>node.classList.toggle('is-configuration-result-kept',keys.has(relationNodeKey(node))));
  wheel.querySelectorAll('[data-layer="placements"] [data-sky][data-placement],[data-layer="leaders"] [data-sky][data-placement]').forEach(node=>node.classList.toggle('is-configuration-result-kept',placements.has(String(node.dataset.sky)+':'+String(node.dataset.placement))));
  wheel.querySelectorAll('.sky-foundation-house-sector[data-sky][data-house]').forEach(node=>node.classList.toggle('is-configuration-result-kept',houses.has(String(node.dataset.sky)+':'+String(node.dataset.house))));
  wheel.querySelectorAll('.sky-foundation-sign-sector[data-sign],.sky-foundation-sign-glyph[data-zodiac-sign]').forEach(node=>{
    let sign=String(node.dataset.sign||'');
    if(sign===''){const ids=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];sign=String(ids.indexOf(String(node.dataset.zodiacSign||'').toLowerCase()))}
    node.classList.toggle('is-configuration-result-kept',signs.has(sign));
  });
}
function refreshConstituentFocus(row){
  const tile=row?.closest('.sky-configuration-result-tile');
  if(tile===openConfigurationTile&&tile.classList.contains('is-expanded'))highlightPattern(tile.__configurationSelectedPattern);
}
function closeConfigurationTile(tile){
  if(!tile)return;
  const expanded=window.RelphiInlineRelationship?.selected?.();
  if(expanded&&tile.contains(expanded))window.RelphiInlineRelationship.collapse();
  tile.classList.remove('is-expanded');
  tile.setAttribute('aria-expanded','false');
  tile.dataset.suppressConfigurationPreview='true';
  const detail=tile.querySelector(':scope>.sky-configuration-result-detail');
  if(detail)detail.hidden=true;
  tile.dataset.revealLevel='';
  clearPatternHighlight();
  
  if(openConfigurationTile===tile)openConfigurationTile=null;
}
function nestedConfigurationMarkup(pattern){
  if(!pattern.nested?.length)return'';
  return'<div class="sky-configuration-nested"><strong>Contained configurations</strong><div class="sky-configuration-nested-list">'+pattern.nested.map(child=>{
    const label=TYPE_MAP.get(child.type)?.label||child.type;
    const exact=configurationExactness(child);
    return'<span class="sky-configuration-nested-item" data-type="'+child.type+'"><b>'+label+'</b><small>'+exact+'</small></span>';
  }).join('')+'</div></div>';
}
// Node order is clockwise in the wheel's coordinate system. The apex, when
// defined by the geometry, anchors A. Otherwise start at the Ascendant.
function orderedConfigurationNodes(pattern,record=resultVertexRecord){
  const apex=pattern.apex||(pattern.type==='kite'?configurationApex(pattern,['sextile']):null);
  const anchor=record(apex||'A:asc')?.value??0;
  return pattern.vertices.slice().sort((a,b)=>{
    if(a===apex)return -1;if(b===apex)return 1;
    return resultNorm((record(a)?.value??0)-anchor)-resultNorm((record(b)?.value??0)-anchor)||a.localeCompare(b);
  });
}
function geometrySignature(pattern,nodes){
  return pattern.edges.map(edge=>[nodes.indexOf(edge.left),nodes.indexOf(edge.right)].sort((a,b)=>a-b).join('-')+':'+edge.aspect).sort().join('|');
}
function configurationFamilies(matches){
  const families=[],records=new Map();
  const record=key=>{if(!records.has(key))records.set(key,resultVertexRecord(key));return records.get(key)};
  // The input is already ordered by maximum and mean harmonic phase.
  for(const pattern of matches){
    const nodes=orderedConfigurationNodes(pattern,record);
    let assigned=false;
    for(const family of families){
      if(pattern.vertices.every(learnVertex))break;
      const reference=family.variants[0],apex=pattern.apex||(pattern.type==='kite'?configurationApex(pattern,['sextile']):null);
      const rotations=apex?[nodes]:nodes.map((_,i)=>nodes.slice(i).concat(nodes.slice(0,i)));
      for(const candidate of rotations){
        if(geometrySignature(pattern,candidate)!==family.signature)continue;
        // A node can move by the combined tolerance of two valid edges.
        // Use the tightest incident harmonic and modular longitude distance.
        const close=candidate.every((key,i)=>{
          if(key===reference.nodes[i])return true;
          const a=record(key)?.value,b=record(reference.nodes[i])?.value;
          if(!Number.isFinite(a)||!Number.isFinite(b))return false;
          const incident=pattern.edges.filter(e=>e.left===key||e.right===key);
          const order=Math.max(1,...incident.map(e=>Number(e.row?.dataset.harmonicOrder)||Number(window.RelphiHarmonicOrb.byId(e.aspect)?.harmonic)||1));
          return Math.min(resultNorm(a-b),resultNorm(b-a))<=2*harmonicWindow()/order+1e-8;
        });
        if(!close)continue;
        family.variants.push({pattern,nodes:candidate});assigned=true;break;
      }
      if(assigned)break;
    }
    if(!assigned)families.push({signature:geometrySignature(pattern,nodes),variants:[{pattern,nodes}]});
  }
  return families;
}
function renderNodeSelectors(tile,pattern){
  const panel=tile.querySelector('.sky-configuration-node-selectors');
  if(!panel)return;
  panel.replaceChildren();
  if(pattern.vertices.every(learnVertex)){panel.hidden=true;return}
  const family=tile.__configurationGroup?.families.find(f=>f.variants.some(v=>v.pattern.key===pattern.key));
  const selected=family?.variants.find(v=>v.pattern.key===pattern.key);
  if(!selected){panel.hidden=true;return}
  panel.hidden=false;
  selected.nodes.forEach((key,index)=>{
    const letter=String.fromCharCode(65+index);
    const options=family.variants.filter(v=>v.nodes.every((k,j)=>j===index||k===selected.nodes[j]));
    const candidates=[...new Set(options.map(v=>v.nodes[index]))];
    const row=document.createElement('div');row.className='sky-configuration-node-row';row.dataset.configurationNode=letter;
    const label=document.createElement('span');label.className='sky-configuration-node-letter';label.textContent=letter;
    const item=vertexLabel(key),record=resultVertexRecord(key);
    const glyph=configurationParticipant(item,record);
    const name=k=>{const v=vertexLabel(k);return window.RelphiSkyStartupMode.placementPrefix(v.sky)+placementWord(v.id)};
    const chip=document.createElement('span');chip.className='sky-configuration-count-chip';chip.textContent=String(candidates.length);chip.setAttribute('aria-label',candidates.length+' compatible candidates');
    let control;
    if(candidates.length>1){
      control=document.createElement('select');control.setAttribute('aria-label','Node '+letter+' placement');
      candidates.forEach(k=>{const option=document.createElement('option');option.value=k;option.textContent=name(k);control.append(option)});
      control.value=key;
      control.addEventListener('change',()=>{
        const next=options.find(v=>v.nodes[index]===control.value);
        if(next)selectConfigurationMatch(tile,next.pattern,null);
      });
    }else{control=document.createElement('span');control.className='sky-configuration-node-name';control.textContent=name(key)}
    row.append(label,glyph,control,chip);panel.append(row);
  });
  // A node in the preview is an alternate doorway to its candidate selector.
  const visual=tile.querySelector('.sky-configuration-result-visual');
  visual?.querySelectorAll('.sky-configuration-vertex-host').forEach(host=>{
    const index=selected.nodes.indexOf(nodeKey(host.dataset.sky,host.dataset.canonicalPlacement));
    if(index<0)return;
    const letter=String.fromCharCode(65+index),row=panel.querySelector('[data-configuration-node="'+letter+'"]');
    host.dataset.nodeLabel=letter;
    const select=row?.querySelector('select');
    if(!select)return;
    host.setAttribute('role','button');host.setAttribute('tabindex','0');host.setAttribute('aria-label','Choose placement for node '+letter);
    const choose=()=>{select.focus();try{select.showPicker?.()}catch(_){}};
    host.addEventListener('click',choose);
    host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});
  });
  paintConfigurationMatchGlyphs(panel);
}
function groupedPatternsForResults(){
  const groups=new Map();
  patternsForResults().forEach(pattern=>{
    if(!groups.has(pattern.type))groups.set(pattern.type,[]);
    groups.get(pattern.type).push(pattern);
  });
  return [...groups.entries()].map(([type,source])=>{
    const matches=source.slice().sort((a,b)=>a.maxPhase-b.maxPhase||a.meanPhase-b.meanPhase||a.key.localeCompare(b.key));
    return{type,matches,representative:matches[0],families:configurationFamilies(matches)};
  }).sort((a,b)=>a.representative.maxPhase-b.representative.maxPhase||a.representative.meanPhase-b.representative.meanPhase);
}
function configurationMatchLabel(pattern){
  return pattern.vertices.map(key=>placementWord(vertexLabel(key).id)).join(' · ');
}
function configurationHoverPointer(event){
  const type=String(event?.pointerType||'');
  return !type||type==='mouse';
}
function configurationParticipant(item,record,compactRow=false){
  const participant=document.createElement('span');
  participant.className='sky-configuration-match-participant';
  participant.dataset.sky=item.sky;
  if(record){participant.dataset.sign=String(record.sign);if(record.house)participant.dataset.house=String(record.house)}
  const signRail=document.createElement('span');
  signRail.className='sky-configuration-match-rail sky-configuration-match-rail-sign';
  signRail.style.background=resultSignColor(record?.sign);
  const glyph=document.createElement('span');
  glyph.className='sky-configuration-match-glyph';
  glyph.dataset.canonicalPlacement=item.id;
  glyph.dataset.sky=item.sky;
  glyph.setAttribute('aria-label',item.sky==='S'?placementWord(item.id)+' · House '+record?.house:'Sky '+item.sky+' '+placementWord(item.id));
  const houseRail=document.createElement('span');
  houseRail.className='sky-configuration-match-rail sky-configuration-match-rail-house';
  houseRail.style.background=resultHouseColor(record?.house);
  participant.append(signRail);
  if(compactRow&&item.sky==='S'){
    const identity=document.createElement('span');identity.className='sky-configuration-sign-identity';identity.append(glyph);
    const display=window.RelphiSkyRelationshipDisplay?.getState?.()||{glyphs:true,names:false};
    // A configuration constituent must retain a sign identity. Unlike
    // Relationships, this compact row has no referents-only label.
    glyph.hidden=display.glyphs===false&&display.names===true;
    const name=document.createElement('span');name.className='sky-configuration-sign-name';name.textContent=placementWord(item.id);name.hidden=!display.names;
    identity.append(name);participant.append(identity);
    const house=window.RelphiHouseMedallion.create(record.house);
    if(house)participant.append(house);
  }else participant.append(glyph);
  participant.append(houseRail);
  return participant;
}
function configurationMatchRow(pattern,index){
  const button=document.createElement('button');
  button.type='button';
  button.className='sky-configuration-match-row';
  button.dataset.configurationMatch=pattern.key;

  const placements=document.createElement('span');
  placements.className='sky-configuration-match-placements';
  pattern.vertices.forEach(key=>{
    const item=vertexLabel(key),record=resultVertexRecord(key);
    const participant=configurationParticipant(item,record,true);
    placements.appendChild(participant);
  });

  button.append(placements);
  const bySign=signPattern(pattern);
  const exactText=configurationExactness(pattern);
  if(!bySign){
    const meta=document.createElement('span');
    meta.className='sky-configuration-match-meta';
    const scope=document.createElement('span');
    scope.textContent=patternScopeLabel(pattern);
    const exact=document.createElement('span');
    exact.textContent=exactText;
    meta.append(scope,exact);
    button.append(meta);
  }
  button.setAttribute('aria-label','Match '+(index+1)+': '+configurationMatchLabel(pattern)+', '+patternScopeLabel(pattern)+(exactText?', '+exactText:''));

  button.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    const tile=button.closest('.sky-configuration-result-tile');
    if(!tile)return;
    selectConfigurationMatch(tile,pattern,button);
  });
  button.addEventListener('pointerenter',event=>{if(configurationHoverPointer(event))highlightPattern(pattern)});
  button.addEventListener('focus',()=>highlightPattern(pattern));
  button.addEventListener('pointerleave',()=>{if(openConfigurationTile?.__configurationSelectedPattern)highlightPattern(openConfigurationTile.__configurationSelectedPattern)});
  button.addEventListener('blur',()=>{if(openConfigurationTile?.__configurationSelectedPattern)highlightPattern(openConfigurationTile.__configurationSelectedPattern)});
  return button;
}
async function paintConfigurationMatchGlyphs(root){
  if(!root)return;
  const templates=window.RelphiRelationshipGlyphTemplates;
  if(!templates?.clone)return;
  const colors=templates.colors||RESULT_COLORS;
  for(const host of root.querySelectorAll('.sky-configuration-match-glyph[data-canonical-placement]')){
    if(host.dataset.canonicalGlyphReady==='true')continue;
    const id=String(host.dataset.canonicalPlacement||''),sky=String(host.dataset.sky||'A').toUpperCase(),color=sky==='S'?resultSignColor(learnSignRecord(id)?.sign):colors?.[sky]||RESULT_COLORS[sky]||RESULT_COLORS.A;
    if(!id)continue;
    let glyph=null;
    try{glyph=await templates.clone(id,color)}catch(error){console.error('[Sky Chart] Configuration match glyph clone failed:',id,error)}
    if(!glyph)continue;
    host.replaceChildren(glyph);
    host.dataset.canonicalGlyphReady='true';
  }
}
function renderSelectedConfiguration(tile,pattern){
  const detail=tile?.querySelector(':scope>.sky-configuration-result-detail');
  if(!detail)return;
  const visual=detail.querySelector('.sky-configuration-result-visual');
  const interpretation=detail.querySelector('.sky-configuration-result-interpretation>span');
  const explanation=detail.querySelector('.sky-configuration-result-explanation');
  if(visual)visual.innerHTML=miniConfigurationMarkup(pattern,{interactive:false});
  if(interpretation)interpretation.textContent=interpretationText(pattern);
  const participants=detail.querySelector('.sky-configuration-constituents');
  const old=window.RelphiInlineRelationship?.selected?.();
  if(old&&participants.contains(old))window.RelphiInlineRelationship.collapse();
  participants.replaceChildren();
  for(const edge of pattern.edges){
    if(!edge.row)continue;
    const row=window.RelphiRelationshipTileLayout.createEmbedded(edge.row);
    participants.append(row);
    window.RelphiRelationshipTileLayout.paintEmbedded(row);
  }
  window.RelphiSkyRelationshipDisplay?.apply(participants,true);
  const oldNested=explanation?.querySelector('.sky-configuration-nested');
  oldNested?.remove();
  if(explanation&&pattern.nested?.length){
    const holder=document.createElement('div');
    holder.innerHTML=nestedConfigurationMarkup(pattern);
    if(holder.firstElementChild)explanation.appendChild(holder.firstElementChild);
  }
  tile.dataset.configurationResult=pattern.key;
  const exact=tile.querySelector(':scope>.sky-configuration-result-summary .sky-configuration-result-exactness');
  if(exact)exact.textContent=configurationExactness(pattern);
  paintConfigurationMiniGlyphs(visual);
  renderNodeSelectors(tile,pattern);
}
async function copySelectedConfiguration(tile,button){
  const pattern=tile?.__configurationSelectedPattern;if(!pattern)return;
  const text='Configurations\n\n'+serializeConfigurationPattern(pattern);
  let ok=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch(_){}
  if(!ok){
    const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');
    Object.assign(area.style,{position:'fixed',left:'-10000px',top:'0',opacity:'0'});
    document.body.appendChild(area);area.select();
    try{ok=document.execCommand('copy')}catch(_){}
    area.remove();
  }
  if(ok&&button){
    const prior=button.textContent;button.textContent='Copied';
    clearTimeout(button.__copyTimer);
    button.__copyTimer=setTimeout(()=>{if(button.isConnected)button.textContent=prior||'Copy'},1100);
  }
}
function selectConfigurationMatch(tile,pattern,row){
  tile.querySelectorAll('.sky-configuration-match-row.is-selected').forEach(node=>node.classList.remove('is-selected'));
  const family=tile.__configurationGroup?.families.find(f=>f.variants.some(v=>v.pattern.key===pattern.key));
  const familyKey=family?.variants[0].pattern.key;
  (row||tile.querySelector('[data-configuration-match="'+CSS.escape(familyKey||pattern.key)+'"]'))?.classList.add('is-selected');
  tile.__configurationSelectedPattern=pattern;
  // Explicitly selecting a configuration replaces an earlier placement or
  // aspect lock through the wheel's own controller.
  const interactions=window.RelphiSkyFoundationInteractions;
  const previous=interactions?.captureFocus?.();
  if(previous?.lockedState||previous?.rowLockedState)interactions.restoreFocus({});
  renderSelectedConfiguration(tile,pattern);
  highlightPattern(pattern);
}
function openConfiguration(tile,group){
  if(tile.classList.contains('is-expanded')){closeConfigurationTile(tile);return}
  if(openConfigurationTile&&openConfigurationTile!==tile)closeConfigurationTile(openConfigurationTile);
  const pattern=group.representative;
  openConfigurationTile=tile;tile.__configurationGroup=group;delete tile.dataset.suppressConfigurationPreview;tile.classList.add('is-expanded');tile.setAttribute('aria-expanded','true');
  let detail=tile.querySelector(':scope>.sky-configuration-result-detail');
  if(!detail){
    detail=document.createElement('div');detail.className='sky-configuration-result-detail';
    detail.innerHTML='<button type="button" class="sky-configuration-tile-copy" aria-label="Copy this expanded configuration">Copy</button><div class="sky-configuration-result-visual"></div><div class="sky-configuration-node-selectors"></div><div class="sky-configuration-constituents"></div><div class="sky-configuration-result-explanation"><div class="sky-configuration-result-interpretation"><strong>Interpretation</strong><span></span></div></div>';
    const tileCopy=detail.querySelector('.sky-configuration-tile-copy');
    if(tileCopy){
      tileCopy.dataset.bound='true';
      tileCopy.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copySelectedConfiguration(tile,tileCopy)});
    }
    if(group.families.length>1){
      const matches=document.createElement('div');matches.className='sky-configuration-match-stack';
  
      const list=document.createElement('div');list.className='sky-configuration-match-list';
      group.families.forEach((family,index)=>list.appendChild(configurationMatchRow(family.variants[0].pattern,index)));
      matches.append(list);detail.appendChild(matches);
    }
    tile.appendChild(detail);
  }
  detail.hidden=false;
  const tileCopy=detail.querySelector('.sky-configuration-tile-copy');
  if(tileCopy&&!tileCopy.dataset.bound){
    tileCopy.dataset.bound='true';
    tileCopy.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copySelectedConfiguration(tile,tileCopy)});
  }
  paintConfigurationMatchGlyphs(detail.querySelector('.sky-configuration-match-list'));
  const firstRow=detail.querySelector('.sky-configuration-match-row[data-configuration-match="'+CSS.escape(pattern.key)+'"]')||detail.querySelector('.sky-configuration-match-row');
  selectConfigurationMatch(tile,pattern,firstRow);
}
function resultGroupTile(group,index){
  const pattern=group.representative,type=TYPE_MAP.get(group.type),tile=document.createElement('article');
  tile.className='sky-configuration-result-tile sky-configuration-type-tile';
  tile.dataset.configurationResult=pattern.key;
  tile.dataset.configurationType=group.type;
  tile.dataset.configurationCount=String(group.families.length);
  tile.dataset.hasStack=group.families.length>1?'true':'false';
  tile.setAttribute('aria-expanded','false');
  const button=document.createElement('button');button.type='button';button.className='sky-configuration-result-summary';
  const thumb=document.createElement('span');thumb.className='sky-configuration-result-thumb';thumb.innerHTML=miniConfigurationMarkup(pattern,{compact:true,interactive:false});
  const copy=document.createElement('span');copy.className='sky-configuration-result-summary-copy';
  const top=document.createElement('span');top.className='sky-configuration-result-summary-top';
  const name=document.createElement('strong');name.textContent=type?.label||group.type;
  const meta=document.createElement('span');meta.className='sky-configuration-result-meta';
  const countChip=document.createElement('span');countChip.className='sky-configuration-count-chip';countChip.textContent='×'+group.families.length;
  const exact=document.createElement('span');exact.className='sky-configuration-result-exactness';exact.textContent=configurationExactness(pattern);
  meta.append(countChip,exact);top.append(name,meta);
  const rail=document.createElement('span');rail.innerHTML=aspectColorRail(pattern);copy.append(top,rail.firstElementChild);
  button.append(thumb,copy);
  button.setAttribute('aria-label',(type?.label||group.type)+', '+group.families.length+' matches. Expand configuration stack.');
  button.addEventListener('click',event=>{event.preventDefault();openConfiguration(tile,group)});
  tile.addEventListener('pointerenter',event=>{if(configurationHoverPointer(event)&&tile.dataset.suppressConfigurationPreview!=='true')highlightPattern(tile.__configurationSelectedPattern||pattern)});
  tile.addEventListener('focusin',()=>{if(tile.dataset.suppressConfigurationPreview!=='true')highlightPattern(tile.__configurationSelectedPattern||pattern)});
  tile.addEventListener('pointerleave',()=>{
    delete tile.dataset.suppressConfigurationPreview;
    if(!tile.classList.contains('is-expanded'))clearPatternHighlight();
  });
  tile.addEventListener('focusout',event=>{
    if(!tile.contains(event.relatedTarget))delete tile.dataset.suppressConfigurationPreview;
    if(!tile.contains(event.relatedTarget)&&!tile.classList.contains('is-expanded'))clearPatternHighlight();
  });
  tile.appendChild(button);return tile;
}
function configurationFocusActive(){
  return configurationScopes().some(scope=>configurationState[scope]?.size>0);
}
function configurationEdgeSignature(edge){return edgeKey(edge.left,edge.right)+':'+String(edge.aspect||'')}
function containsConfiguration(parent,child){
  if(!parent||!child||parent.vertices.length<=child.vertices.length)return false;
  const vertices=new Set(parent.vertices);if(!child.vertices.every(key=>vertices.has(key)))return false;
  const edges=new Set(parent.edges.map(configurationEdgeSignature));
  return child.edges.every(edge=>edges.has(configurationEdgeSignature(edge)));
}
function hierarchicalPatterns(source){
  const list=source.map(pattern=>({...pattern,nested:[]}));
  const parentFor=new Map();
  list.forEach(child=>{
    const candidates=list.filter(parent=>containsConfiguration(parent,child)).sort((a,b)=>a.vertices.length-b.vertices.length||a.edges.length-b.edges.length||a.maxPhase-b.maxPhase);
    if(candidates.length)parentFor.set(child.key,candidates[0].key);
  });
  const byKey=new Map(list.map(pattern=>[pattern.key,pattern]));
  list.forEach(child=>{const parentKey=parentFor.get(child.key);if(parentKey)byKey.get(parentKey)?.nested.push(child)});
  list.forEach(pattern=>pattern.nested.sort((a,b)=>a.maxPhase-b.maxPhase||a.meanPhase-b.meanPhase));
  return list.filter(pattern=>!parentFor.has(pattern.key));
}
function rawPatternsForResults(){return selectedPatternsForVisibility()}
function patternsForResults(){return learnMode()?rawPatternsForResults():hierarchicalPatterns(rawPatternsForResults())}

let configurationCopyTimer=0,configurationExportBusy=false,configurationExportLibrary=null;
function configurationVertexText(key){
  const record=resultVertexRecord(key),item=vertexLabel(key);
  if(learnVertex(key)&&record)return (learnAngleMode()?record.name+' · ':'')+CONFIG_SIGN_NAMES[record.sign]+' · H'+record.house;
  if(!record)return window.RelphiSkyStartupMode.placementPrefix(item.sky)+item.label;
  const signNames=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const sign=Math.floor(resultNorm(record.value)/30),within=resultNorm(record.value)-sign*30,degree=Math.floor(within),minute=Math.floor((within-degree)*60+1e-7);
  const house=Number(record.house),houseText=Number.isFinite(house)&&house>=1&&house<=12?' · H'+Math.trunc(house):'';
  return window.RelphiSkyStartupMode.placementPrefix(item.sky)+item.label+' '+degree+'°'+String(minute).padStart(2,'0')+'′ '+signNames[sign]+houseText;
}
function serializeConfigurationPattern(pattern){
  const type=TYPE_MAP.get(pattern.type)?.label||pattern.type;
  const scope=patternScopeLabel(pattern);
  const exact=configurationExactness(pattern);
  const vertices=pattern.vertices.map(configurationVertexText).join(' · ');
  const recipe=CONFIG_STRUCTURE[pattern.type]||'compound aspect pattern';
  const interpretation=interpretationText(pattern);
  const nested=pattern.nested?.length?'\nContained: '+pattern.nested.map(child=>(TYPE_MAP.get(child.type)?.label||child.type)+(configurationExactness(child)?' · '+configurationExactness(child):'')).join(' · '):'';
  return type+' · '+scope+(exact?' · '+exact:'')+'\nStructure: '+recipe+'\n'+vertices+'\nInterpretation: '+interpretation+nested;
}
function visibleConfigurationRepresentatives(){
  const active=openConfigurationTile?.__configurationSelectedPattern;
  return groupedPatternsForResults().flatMap(group=>group.families.map(family=>family.variants.find(v=>v.pattern.key===active?.key)?.pattern||family.variants[0].pattern));
}
function serializeVisibleConfigurations(){
  const current=visibleConfigurationRepresentatives();
  if(!current.length)return'';
  return 'Configurations\n\n'+current.map(serializeConfigurationPattern).join('\n\n');
}
async function copyVisibleConfigurations(button){
  const text=serializeVisibleConfigurations();if(!text)return;
  let ok=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch(_){}
  if(!ok){
    const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');Object.assign(area.style,{position:'fixed',left:'-10000px',top:'0',opacity:'0'});document.body.appendChild(area);area.select();try{ok=document.execCommand('copy')}catch(_){}area.remove();
  }
  if(ok&&button){
    const count=visibleConfigurationRepresentatives().length;button.textContent='Copied '+count;clearTimeout(configurationCopyTimer);configurationCopyTimer=setTimeout(()=>{if(button.isConnected)button.textContent='Copy'},1200);
  }
}
function loadConfigurationExporter(){
  if(window.htmlToImage?.toPng)return Promise.resolve(window.htmlToImage);
  if(configurationExportLibrary)return configurationExportLibrary;
  const src='https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js';
  configurationExportLibrary=new Promise((resolve,reject)=>{
    const existing=document.querySelector('script[src="'+src+'"]');
    if(existing){if(window.htmlToImage?.toPng)return resolve(window.htmlToImage);existing.addEventListener('load',()=>window.htmlToImage?.toPng?resolve(window.htmlToImage):reject(new Error('PNG exporter unavailable.')),{once:true});existing.addEventListener('error',()=>reject(new Error('PNG exporter did not load.')),{once:true});return}
    const script=document.createElement('script');script.src=src;script.async=true;script.crossOrigin='anonymous';script.addEventListener('load',()=>window.htmlToImage?.toPng?resolve(window.htmlToImage):reject(new Error('PNG exporter unavailable.')),{once:true});script.addEventListener('error',()=>reject(new Error('PNG exporter did not load.')),{once:true});document.head.appendChild(script);
  });
  return configurationExportLibrary;
}
function configurationExportName(){
  const safe=value=>String(value||'sky').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'sky';
  const sky=slot=>{try{const data=resultRead(slot)||{};return data.metadata?.savedSkyName||data.name||data.displayName||data.skyName||data.title||('sky-'+slot.toLowerCase())}catch(_){return'sky-'+slot.toLowerCase()}};
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/T(\d{4}).*/, '-$1');
  return learnMode()?'configurations-by-sign-'+stamp+'.png':safe(sky('A'))+'-vs-'+safe(sky('B'))+'-configurations-'+stamp+'.png';
}
async function downloadVisibleConfigurations(button){
  if(configurationExportBusy)return;
  const source=document.getElementById(RESULT_PANEL_ID);if(!source||source.hidden)return;
  configurationExportBusy=true;if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
  let host=null;
  try{
    const width=Math.max(560,Math.ceil(source.getBoundingClientRect().width||700));
    host=document.createElement('div');Object.assign(host.style,{position:'fixed',left:'-100000px',top:'0',width:width+'px',background:'#fffdf8',zIndex:'-1'});document.body.appendChild(host);
    const clone=source.cloneNode(true);clone.removeAttribute('hidden');clone.querySelector('.sky-configuration-results-actions')?.querySelectorAll('button').forEach(node=>node.remove());clone.querySelectorAll('.sky-foundation-harmonic-show-more').forEach(node=>node.remove());clone.style.width=width+'px';host.appendChild(clone);
    if(document.fonts?.ready)await document.fonts.ready.catch(()=>{});
    const exporter=await loadConfigurationExporter();
    const height=Math.max(1,Math.ceil(clone.scrollHeight||clone.getBoundingClientRect().height||300)),pixelRatio=Math.min(2,Math.max(1,window.devicePixelRatio||1));
    const dataUrl=await exporter.toPng(clone,{cacheBust:false,backgroundColor:'#fffdf8',width,height,pixelRatio,canvasWidth:Math.ceil(width*pixelRatio),canvasHeight:Math.ceil(height*pixelRatio),skipAutoScale:true,includeQueryParams:false});
    const a=document.createElement('a');a.href=dataUrl;a.download=configurationExportName();a.style.display='none';document.body.appendChild(a);a.click();a.remove();
  }catch(error){console.error('Configuration export failed:',error)}
  finally{host?.remove();configurationExportBusy=false;if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy')}}
}
function bindConfigurationActions(panel){
  const copy=panel?.querySelector('.sky-configuration-copy-button'),download=panel?.querySelector('.sky-configuration-download-button');
  if(copy&&!copy.dataset.bound){copy.dataset.bound='true';copy.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copyVisibleConfigurations(copy)})}
  if(download&&!download.dataset.bound){download.dataset.bound='true';download.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();downloadVisibleConfigurations(download)})}
}
// The ceiling graph is the same detector with only the Harmonic Window
// widened. Do not enable Inevitable or relax the configuration selection.
function configurationRevealPlan(){
  const model=window.RelphiHarmonicOrb,current=harmonicWindow(),max=model.maxWindow;
  if((learnMode()&&!learnAngleMode())||!configurationFocusActive()||model.mode!=="harmonic"||current>=max)return {current,count:0,next:null};
  if(ceilingPatterns===null)ceilingPatterns=detect(undefined,max).patterns;
  const remaining=selectedPatternsForVisibility(ceilingPatterns).filter(pattern=>pattern.maxPhase>current+1e-8&&pattern.maxPhase<=max+1e-8);
  return {current,count:remaining.length,next:model.nextRevealWindow(remaining.map(pattern=>pattern.maxPhase),current,max)};
}
function renderHarmonicHelper(panel){
  const button=panel.querySelector('[data-configuration-harmonic-show-more]');
  if(!button)return;
  const {current,count,next}=configurationRevealPlan();
  const canReveal=next!==null&&count>0;
  button.hidden=!canReveal;
  button.textContent=canReveal?count+' more beyond '+Number(current.toFixed(2))+'° · Increase to '+next+'°':'';
  button.setAttribute('aria-label',canReveal?'Increase Harmonic Window to '+next+' degrees to reveal additional configurations':'Show more configurations');
  if(!button.dataset.bound){
    button.dataset.bound='true';
    button.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      const {next}=configurationRevealPlan();
      if(next!==null)window.RelphiHarmonicOrb.setWindow(next);
    });
  }
}
function renderResultsPanel(){
  const panel=ensureResultsPanel();if(!panel)return;
  const signMode=window.RelphiSkyStartupMode?.usesSignAspects?.()===true;
  panel.dataset.configurationMode=signMode?(learnAngleMode()?'angles':'signs'):'placements';
  panel.querySelector('.sky-configuration-results-heading h2').textContent=signMode?(learnAngleMode()?'Configurations by Angle':'Configurations by Sign'):'Configurations';
  const visiblePatterns=patternsForResults(),groups=groupedPatternsForResults();
  const empty=!visiblePatterns.length;
  const currentKeys=new Set(rawPatternsForResults().map(pattern=>pattern.key));
  const additional=selectedPatternsForVisibility(inevitablePatterns).filter(pattern=>!currentKeys.has(pattern.key)).length;
  const helper=panel.querySelector('.sky-configuration-inevitable-helper');
  if(helper){
    const canReveal=additional>0&&!learnMode()&&!window.RelphiSkyAspectEligibility.inevitableEnabled();
    helper.hidden=!canReveal;
    helper.textContent=canReveal?additional+' more with Inevitable · Enable Inevitable':'';
    helper.setAttribute('aria-label',canReveal?'Enable Inevitable to reveal '+additional+' additional configuration'+(additional===1?'':'s'):'Enable Inevitable');
    if(!helper.dataset.bound){
      helper.dataset.bound='true';
      helper.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();
        window.RelphiSkyAspectEligibility.setInevitable(true);
      });
    }
  }
  bindConfigurationActions(panel);
  renderHarmonicHelper(panel);
  const count=panel.querySelector('.sky-configuration-results-count'),grid=panel.querySelector('.sky-configuration-results-grid');
  panel.querySelectorAll('.sky-configuration-copy-button,.sky-configuration-download-button').forEach(button=>button.disabled=empty);
  if(empty){
    clearPatternHighlight();openConfigurationTile=null;
    if(count)count.textContent='0 matches';
    if(grid){grid.replaceChildren();if(configurationFocusActive()){const note=document.createElement('p');note.className='sky-configuration-empty';note.textContent='No configurations match your selection.';grid.appendChild(note)}}
    return;
  }
  if(grid){
    const prior=openConfigurationTile?.isConnected?openConfigurationTile.__configurationSelectedPattern:null;
    clearPatternHighlight();
    grid.replaceChildren();groups.forEach((group,index)=>grid.appendChild(resultGroupTile(group,index)));
    openConfigurationTile=null;
    if(prior&&!panel.hidden){const group=groups.find(g=>g.type===prior.type),match=group?.matches.find(p=>p.key===prior.key),tile=grid.querySelector('[data-configuration-type="'+CSS.escape(prior.type)+'"]');if(tile&&match){openConfiguration(tile,group);selectConfigurationMatch(tile,match,tile.querySelector('[data-configuration-match="'+CSS.escape(match.key)+'"]'));}}
  }
  const currentCount=groups.reduce((n,g)=>n+g.families.length,0);
  if(count)count.textContent=currentCount+' match'+(currentCount===1?'':'es');
  paintConfigurationMiniGlyphs(grid);
}
const CONFIG_STORAGE_KEY='relphiSkyConfigurationMatrixV1';
const configurationState=Object.fromEntries(SCOPES.map(scope=>[scope.id,new Set()]));
configurationState.signs=new Set(TYPE_IDS.filter(id=>id!=='thors-hammer'));
function configurationScopes(){return learnMode()?['signs']:activeScopes()}
(function loadPersistedConfigurationState(){try{const saved=JSON.parse(window.RelphiSkyWorkingStorage.getItem(CONFIG_STORAGE_KEY)||'null');if(!saved||typeof saved!=='object')return;SCOPES.forEach(scope=>{if(Array.isArray(saved[scope.id]))configurationState[scope.id]=new Set(saved[scope.id].filter(type=>TYPE_IDS.includes(type)))})}catch(_){}})();
let patterns=[], inevitablePatterns=[], ceilingPatterns=null;
let queued=false;
let applying=false;
function harmonicWindow(){const model=window.RelphiHarmonicOrb;const value=Number(model?.getWindow?.()??model?.defaultWindow??6);return Number.isFinite(value)?value:6}
function bActive(){return window.RelphiSkyStartupMode.hasComparisonSky()}
function relationshipMode(row){const raw=String(row?.dataset?.relationshipMode||'').toUpperCase();if(raw==='A-A'||raw==='B-B'||raw==='A-B')return raw;if(raw==='B-A')return'A-B';const l=String(row?.dataset?.leftSky||'').toUpperCase(),r=String(row?.dataset?.rightSky||'').toUpperCase();if(l&&r)return l===r?`${l}-${r}`:'A-B';return'A-B'}
function activeScopes(){return bActive()?SCOPES.map(scope=>scope.id):['A-A']}
function activeMode(mode){return activeScopes().includes(mode)}
function nodeKey(sky,placement){return`${String(sky||'').toUpperCase()}:${String(placement||'')}`}
function edgeKey(a,b){return a<b?a+'|'+b:b+'|'+a}
function patternKey(type,vertices){return`${type}:${vertices.slice().sort().join('|')}`}
function phaseError(row){const rawPhase=row.dataset.phaseError;if(rawPhase!=null&&rawPhase!==''&&Number.isFinite(Number(rawPhase)))return Math.abs(Number(rawPhase));const rawOrb=row.dataset.sourceOrb??row.dataset.orb;const orb=rawOrb==null||rawOrb===''?NaN:Number(rawOrb),harmonic=Number(row.dataset.harmonicOrder)||1;return Number.isFinite(orb)?Math.abs(orb)*harmonic:Number.POSITIVE_INFINITY}
function eligibleRow(row,windowValue,includeInevitable){if(!window.RelphiSkyAspectEligibility.allows(row,includeInevitable))return false;if(!activeMode(relationshipMode(row)))return false;if(row.classList.contains('sky-foundation-single-sky-cross-hidden'))return false;return phaseError(row)<=window.RelphiHarmonicOrb.phaseLimit(row,windowValue)+1e-7}
function endpoint(row,side){const prefix=side==='left'?'left':'right';return{key:nodeKey(row.dataset[`${prefix}Sky`],row.dataset[`${prefix}Placement`]),sky:String(row.dataset[`${prefix}Sky`]||'').toUpperCase(),placement:String(row.dataset[`${prefix}Placement`]||''),sign:Number(row.dataset[`${prefix}Sign`]),house:Number(row.dataset[`${prefix}House`])}}
function collectLearnGraph(limit){
  const nodes=new Map(),edges=new Map();
  const angular=learnAngleMode(),windowValue=angular?limit:0;
  const ids=angular?window.RelphiSkyStartupMode.readLearnAngleRecords().map(record=>record.id):CONFIG_SIGN_NAMES.map(name=>name.toLowerCase());
  for(const id of ids)nodes.set('S:'+id,learnSignRecord(id));
  // Use the existing relationship rows and the canonical phase window, never a separate pattern approximation.
  for(const row of document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row[data-learn-relationship="true"]')){
    const left='S:'+row.dataset.leftPlacement,right='S:'+row.dataset.rightPlacement,aspect=row.dataset.aspect,phase=angular?phaseError(row):0;
    if(!nodes.has(left)||!nodes.has(right)||left===right||!aspect||(angular&&phase>window.RelphiHarmonicOrb.phaseLimit(row,windowValue)+1e-7))continue;
    const key=edgeKey(left,right),byAspect=edges.get(key)||new Map();byAspect.set(aspect,{row,aspect,phase,left,right});edges.set(key,byAspect);
  }
  return {windowValue,nodes,edges};
}
function collectGraph(includeInevitable,windowValue){
  if(learnMode())return collectLearnGraph(windowValue);
  const rows=[...document.querySelectorAll('#skyFoundationRelationshipList .sky-foundation-relationship-row[data-aspect]')].filter(row=>eligibleRow(row,windowValue,includeInevitable));
  const nodes=new Map(),edges=new Map();
  for(const row of rows){
    const left=endpoint(row,'left'),right=endpoint(row,'right');if(!left.key||!right.key||left.key===right.key)continue;
    nodes.set(left.key,left);nodes.set(right.key,right);
    const key=edgeKey(left.key,right.key),aspect=String(row.dataset.aspect||'');if(!aspect)continue;
    let byAspect=edges.get(key);if(!byAspect){byAspect=new Map();edges.set(key,byAspect)}
    const current=byAspect.get(aspect),phase=phaseError(row);if(!current||phase<current.phase)byAspect.set(aspect,{row,aspect,phase,left:left.key,right:right.key});
  }
  return{windowValue,nodes,edges};
}
function getEdge(graph,a,b,aspect){return graph.edges.get(edgeKey(a,b))?.get(aspect)||null}
function required(graph,pairs){const edges=[];for(const [a,b,aspect] of pairs){const edge=getEdge(graph,a,b,aspect);if(!edge)return null;edges.push(edge)}return edges}
function addPattern(out,seen,type,vertices,edges,meta={}){const key=patternKey(type,vertices);if(seen.has(key))return;seen.add(key);const phases=edges.map(edge=>edge.phase).filter(Number.isFinite);out.push({key,type,vertices:vertices.slice(),edges:edges.slice(),maxPhase:phases.length?Math.max(...phases):Number.POSITIVE_INFINITY,meanPhase:phases.length?phases.reduce((sum,value)=>sum+value,0)/phases.length:Number.POSITIVE_INFINITY,...meta})}
// Every supported triangle and quadrilateral requires an aspect on every
// pair. Enumerate only complete subgraphs of the eligible aspect types,
// preserving the original node order and the exact pattern validators.
function* connectedCombinations(graph,nodes,size,aspects){
  const allowed=new Set(aspects),forward=new Map(nodes.map(key=>[key,new Set()])),order=new Map(nodes.map((key,index)=>[key,index]));
  for(const byAspect of graph.edges.values()){
    const edge=[...byAspect.values()].find(item=>allowed.has(item.aspect));
    if(!edge)continue;
    const a=edge.left,b=edge.right;
    if(order.get(a)<order.get(b))forward.get(a).add(b);else forward.get(b).add(a);
  }
  function* walk(candidates,pick){
    if(pick.length===size){yield pick;return}
    const remaining=size-pick.length;
    for(let index=0;index<=candidates.length-remaining;index++){
      const key=candidates[index],neighbors=forward.get(key);
      yield* walk(candidates.slice(index+1).filter(candidate=>neighbors.has(candidate)),[...pick,key]);
    }
  }
  yield* walk(nodes,[]);
}
function aspectCounts(graph,vertices,expected=null){
  const pairs=[];
  for(let i=0;i<vertices.length;i+=1)for(let j=i+1;j<vertices.length;j+=1){
    const a=vertices[i],b=vertices[j],byAspect=graph.edges.get(edgeKey(a,b)),options=byAspect?[...byAspect.values()]:[];
    if(!options.length)return null;
    pairs.push(options);
  }
  if(!expected){
    const counts=new Map(),edges=[];
    for(const options of pairs){
      let chosen=null;
      for(const edge of options)if(!chosen||edge.phase<chosen.phase)chosen=edge;
      if(!chosen)return null;
      counts.set(chosen.aspect,(counts.get(chosen.aspect)||0)+1);edges.push(chosen);
    }
    return{counts,edges};
  }
  const target=new Map(Object.entries(expected)),chosen=[];
  function walk(index,counts){
    if(index===pairs.length){
      for(const [aspect,count] of target)if((counts.get(aspect)||0)!==count)return null;
      return chosen.slice();
    }
    for(const edge of pairs[index]){
      if(!target.has(edge.aspect))continue;
      const next=(counts.get(edge.aspect)||0)+1;
      if(next>target.get(edge.aspect))continue;
      counts.set(edge.aspect,next);chosen.push(edge);
      const found=walk(index+1,counts);if(found)return found;
      chosen.pop();if(next===1)counts.delete(edge.aspect);else counts.set(edge.aspect,next-1);
    }
    return null;
  }
  const edges=walk(0,new Map());if(!edges)return null;
  const counts=new Map();edges.forEach(edge=>counts.set(edge.aspect,(counts.get(edge.aspect)||0)+1));
  return{counts,edges};
}
function countIs(counts,expected){for(const [aspect,count] of Object.entries(expected))if((counts.get(aspect)||0)!==count)return false;let total=0;for(const count of counts.values())total+=count;return total===Object.values(expected).reduce((sum,value)=>sum+value,0)}
function grandSextileEdges(graph,vertices){
  if(vertices.length!==6)return null;
  const ordered=vertices.slice().sort((a,b)=>{
    const av=Number(graph.nodes.get(a)?.value),bv=Number(graph.nodes.get(b)?.value);
    if(!Number.isFinite(av)&&!Number.isFinite(bv))return String(a).localeCompare(String(b));
    if(!Number.isFinite(av))return 1;
    if(!Number.isFinite(bv))return -1;
    return resultNorm(av)-resultNorm(bv);
  });
  if(ordered.some(key=>!Number.isFinite(Number(graph.nodes.get(key)?.value))))return null;
  const pairs=[];
  for(let i=0;i<6;i+=1)pairs.push([ordered[i],ordered[(i+1)%6],'sextile']);
  for(let i=0;i<6;i+=1)pairs.push([ordered[i],ordered[(i+2)%6],'trine']);
  for(let i=0;i<3;i+=1)pairs.push([ordered[i],ordered[i+3],'opposition']);
  const edges=required(graph,pairs);
  return edges?{vertices:ordered,edges}:null;
}
function grandCrossEdges(graph,vertices){
  if(vertices.length!==4)return null;
  const [a,b,c,d]=vertices;
  const pairings=[
    [[a,b],[c,d]],
    [[a,c],[b,d]],
    [[a,d],[b,c]]
  ];
  for(const [[o1a,o1b],[o2a,o2b]] of pairings){
    const edges=required(graph,[
      [o1a,o1b,'opposition'],
      [o2a,o2b,'opposition'],
      [o1a,o2a,'square'],
      [o1a,o2b,'square'],
      [o1b,o2a,'square'],
      [o1b,o2b,'square']
    ]);
    if(edges)return edges;
  }
  return null;
}
function detect(includeInevitable,windowValue=harmonicWindow()){
  const graph=collectGraph(includeInevitable,windowValue),nodes=[...graph.nodes.keys()],out=[],seen=new Set();
  for(const [a,b,c] of connectedCombinations(graph,nodes,3,['trine','sextile','quincunx','opposition','square','tri-octile'])){
    let edges=required(graph,[[a,b,'trine'],[a,c,'trine'],[b,c,'trine']]);if(edges)addPattern(out,seen,'grand-trine',[a,b,c],edges);
    const triple=[[a,b,c],[a,c,b],[b,c,a]];
    for(const [base1,base2,apex] of triple){
      edges=required(graph,[[base1,base2,'sextile'],[base1,apex,'quincunx'],[base2,apex,'quincunx']]);if(edges)addPattern(out,seen,'yod',[a,b,c],edges,{apex});
      edges=required(graph,[[base1,base2,'opposition'],[base1,apex,'square'],[base2,apex,'square']]);if(edges)addPattern(out,seen,'t-square',[a,b,c],edges,{apex});
      edges=required(graph,[[base1,base2,'trine'],[base1,apex,'sextile'],[base2,apex,'sextile']]);if(edges)addPattern(out,seen,'minor-grand-trine',[a,b,c],edges,{apex});
      edges=required(graph,[[base1,base2,'square'],[base1,apex,'tri-octile'],[base2,apex,'tri-octile']]);if(edges)addPattern(out,seen,'thors-hammer',[a,b,c],edges,{apex});
    }
  }
  for(const vertices of connectedCombinations(graph,nodes,4,['opposition','trine','sextile','square'])){
    let info=aspectCounts(graph,vertices,{opposition:2,trine:2,sextile:2});if(info)addPattern(out,seen,'mystic-rectangle',vertices,info.edges);
    const grandCross=grandCrossEdges(graph,vertices);if(grandCross)addPattern(out,seen,'grand-cross',vertices,grandCross);
    info=aspectCounts(graph,vertices,{trine:3,sextile:2,opposition:1});if(info)addPattern(out,seen,'kite',vertices,info.edges);
    info=aspectCounts(graph,vertices,{opposition:1,trine:2,sextile:3});if(info)addPattern(out,seen,'cradle',vertices,info.edges);
  }
  const grandTrines=out.filter(pattern=>pattern.type==='grand-trine');
  for(let i=0;i<grandTrines.length;i+=1)for(let j=i+1;j<grandTrines.length;j+=1){
    const union=[...new Set([...grandTrines[i].vertices,...grandTrines[j].vertices])];if(union.length!==6)continue;
    const star=grandSextileEdges(graph,union);if(star)addPattern(out,seen,'grand-sextile',star.vertices,star.edges);
  }
  out.sort((a,b)=>a.maxPhase-b.maxPhase||a.meanPhase-b.meanPhase||TYPES.findIndex(type=>type.id===a.type)-TYPES.findIndex(type=>type.id===b.type));
  return{graph,patterns:out};
}
function patternScope(pattern){
  if(pattern?.vertices?.every(learnVertex))return'signs';
  const skies=new Set((pattern?.vertices||[]).map(key=>String(key).split(':')[0]).filter(sky=>sky==='A'||sky==='B'));
  if(skies.size===1){const sky=[...skies][0];return sky+'-'+sky}
  return'A-B';
}
function configCells(scope,type){
  const available=configurationScopes(),scopes=scope==='all'?available:available.includes(scope)?[scope]:[];
  const eligible=learnMode()&&!learnAngleMode()?TYPE_IDS.filter(id=>id!=='thors-hammer'):TYPE_IDS;
  const types=type==='all'?eligible:eligible.includes(type)?[type]:[];
  const out=[];scopes.forEach(scopeId=>types.forEach(typeId=>out.push([scopeId,typeId])));return out;
}
function configCellState(scope,type){
  const target=configCells(scope,type),selected=target.filter(([scopeId,typeId])=>configurationState[scopeId].has(typeId)).length;
  return{available:target.length,selected,checked:target.length>0&&selected===target.length,indeterminate:selected>0&&selected<target.length};
}
function setConfigCells(scope,type,checked){configCells(scope,type).forEach(([scopeId,typeId])=>checked?configurationState[scopeId].add(typeId):configurationState[scopeId].delete(typeId))}
function configurationMatrix(){return Object.fromEntries(SCOPES.map(scope=>[scope.id,TYPE_IDS.filter(type=>configurationState[scope.id].has(type))]))}
function saveConfigurationState(){try{window.RelphiSkyWorkingStorage.setItem(CONFIG_STORAGE_KEY,JSON.stringify(configurationMatrix()))}catch(_){}}
function configChoice(scope,type,labelText){
  const label=document.createElement('label');label.className='sky-chart-aspect-matrix-choice sky-chart-configuration-matrix-choice';
  const input=document.createElement('input');input.type='checkbox';input.dataset.configurationScope=scope;input.dataset.configurationType=type;input.setAttribute('aria-label',labelText);
  const text=document.createElement('span');text.textContent=scope==='all'?'All':SCOPES.find(item=>item.id===scope)?.label||scope;
  label.append(input,text);return label;
}
function configRow(type,labelText,master=false){
  const row=document.createElement('div');row.className='sky-chart-configuration-choice'+(master?' sky-chart-configuration-choice-master':'');row.dataset.configurationRow=type;
  const name=document.createElement('strong');name.className='sky-chart-configuration-name';name.textContent=labelText;
  const choices=document.createElement('div');choices.className='sky-chart-configuration-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label',labelText);
  const scopes=!learnMode()&&bActive()?SCOPES:[];
  choices.append(configChoice('all',type,labelText+(learnMode()?(learnAngleMode()?' by angle':' by sign'):': all relationship scopes')),...scopes.map(scope=>configChoice(scope.id,type,labelText+': '+scope.label)));
  row.append(name,choices);return row;
}
function syncConfigInputs(){
  document.querySelectorAll('[data-configuration-scope][data-configuration-type]').forEach(input=>{
    const current=configCellState(input.dataset.configurationScope,input.dataset.configurationType);
    input.checked=current.checked;input.indeterminate=current.indeterminate;input.disabled=current.available===0;
  });
}
function renderConfigurationSection(){
  const panel=ensureResultsPanel(),selector=panel?.querySelector('.sky-configuration-selector'),body=selector?.querySelector('.sky-configuration-selector-body');if(!body)return;
  const signMode=learnMode(),mode=signMode?(learnAngleMode()?'angles':'signs'):'placements';selector.hidden=false;
  const existing=body.querySelector('.sky-chart-configuration-section'),scopeCount=String(!signMode&&bActive()?4:1);
  if(existing?.dataset.configurationScopeCount===scopeCount&&existing.dataset.configurationMode===mode){syncConfigInputs();return;}
  if(!existing||existing.dataset.configurationMode!==mode)selector.open=!configurationFocusActive();
  existing?.remove();
  const section=document.createElement('section');section.className='sky-chart-configuration-section';section.dataset.configurationScopeCount=scopeCount;section.dataset.configurationMode=mode;section.setAttribute('aria-label','Configurations');
  const title=document.createElement('div');title.className='sky-chart-configuration-title';
  const heading=document.createElement('strong');heading.textContent='Configurations';
  const cols=document.createElement('div');cols.className='sky-chart-configuration-title-choices';
  const labels=!signMode&&bActive()?['All','A↔A','B↔B','A↔B']:['All'];labels.forEach(text=>{const span=document.createElement('span');span.textContent=text;cols.appendChild(span)});
  title.append(heading,cols);section.appendChild(title);
  const list=document.createElement('div');list.className='sky-chart-configuration-list';
  list.appendChild(configRow('all','All configurations',true));TYPES.forEach(type=>{const row=configRow(type.id,type.label,false);if(signMode&&!learnAngleMode()&&type.id==='thors-hammer'){const note=document.createElement('small');note.className='sky-configuration-sign-lattice-note';note.textContent='Not possible by sign: 135° is not a multiple of 30°.';row.append(note);}list.appendChild(row)});
  section.appendChild(list);body.appendChild(section);syncConfigInputs();
}
function relationIndex(edge){return String(edge?.row?.dataset?.relationIndex||'')}
function relationNodeKey(node){
  if(!node)return '';
  if(node.dataset.aspect&&node.dataset.leftPlacement&&node.dataset.rightPlacement&&node.dataset.leftSky&&node.dataset.rightSky)return window.RelphiHarmonicOrb.relationshipIdentity(node);
  const index=String(node.dataset.relationIndex||'');
  if(index)return `idx:${index}`;
  const aspect=String(node?.dataset?.aspect||''),left=nodeKey(node?.dataset?.leftSky,node?.dataset?.leftPlacement),right=nodeKey(node?.dataset?.rightSky,node?.dataset?.rightPlacement);
  return aspect&&left&&right?`${edgeKey(left,right)}:${aspect}`:'';
}
function edgeNodeKey(edge){return relationNodeKey(edge?.row)||`${edgeKey(edge?.left,edge?.right)}:${edge?.aspect||''}`}
function selectedPatternsForVisibility(source=patterns){return source.filter(pattern=>configurationState[patternScope(pattern)]?.has(pattern.type))}
function selectedRelationshipKeys(){
  return new Set(selectedPatternsForVisibility().flatMap(pattern=>pattern.edges.map(edgeNodeKey)));
}
function participates(node){const key=relationNodeKey(node);return!!key&&selectedRelationshipKeys().has(key)}
function patternsForNode(node){const key=relationNodeKey(node);return key?selectedPatternsForVisibility().filter(pattern=>pattern.edges.some(edge=>edgeNodeKey(edge)===key)):[]}
function clearWheelSelection(){
  if(openConfigurationTile)closeConfigurationTile(openConfigurationTile);
  else clearPatternHighlight();
}
function selectFromWheel(node){
  const matches=patternsForNode(node);
  if(!matches.length){clearWheelSelection();return false}
  const active=document.querySelector('#skyFoundationWheelMount>.sky-foundation-wheel')?.dataset.configurationFocus;
  if(active&&matches.some(p=>p.key===active)){
    clearPatternHighlight();return false;
  }
  const best=matches.sort((a,b)=>a.maxPhase-b.maxPhase||a.meanPhase-b.meanPhase||a.key.localeCompare(b.key))[0];
  const group=groupedPatternsForResults().find(g=>g.matches.some(m=>m.key===best.key));
  const tile=group&&document.querySelector('.sky-configuration-result-tile[data-configuration-type="'+CSS.escape(group.type)+'"]');
  if(tile){
    if(tile!==openConfigurationTile)openConfiguration(tile,group);
    selectConfigurationMatch(tile,group.matches.find(p=>p.key===best.key),tile.querySelector('[data-configuration-match="'+CSS.escape(best.key)+'"]'));
  }else {clearWheelSelection();highlightPattern(best);}
  return true;
}
function markParticipants(){
  const keys=selectedRelationshipKeys();
  document.querySelectorAll('.sky-foundation-relationship-row,[data-layer="aspects"]>.sky-foundation-aspect').forEach(node=>node.classList.toggle('sky-chart-configuration-participant',keys.has(relationNodeKey(node))));
}
function ensureOverlay(){
  const wheel=document.querySelector('#skyFoundationWheelMount>.sky-foundation-wheel');if(!wheel)return null;
  let layer=wheel.querySelector('[data-layer="configurations"]');if(layer)return layer;
  layer=document.createElementNS('http://www.w3.org/2000/svg','g');layer.dataset.layer='configurations';layer.classList.add('sky-chart-configuration-overlay');const ink=wheel.querySelector('[data-wheel-aspect-ink]');if(!ink)return null;ink.appendChild(layer);return layer;
}
function renderOverlay(){
  const layer=ensureOverlay();if(!layer)return;layer.replaceChildren();clearPeerHighlight();markParticipants();
  const chosen=selectedPatternsForVisibility(),linesByEdge=new Map();
  // In Learn the ordinary 66 lines are the default picture; only the selected
  // configuration's edges are overlaid when consulting a result.
  layer.dataset.configurationMode=learnMode()?(learnAngleMode()?'angles':'signs'):'placements';
  const bases=new Map();
  if(chosen.length)document.querySelectorAll('[data-layer="aspects"]>.sky-foundation-aspect:not(.sky-foundation-aspect-hit)').forEach(line=>bases.set(relationNodeKey(line),line));
  for(const pattern of chosen)for(const edge of pattern.edges){
    const key=edgeNodeKey(edge);let line=linesByEdge.get(key);
    if(!line){
      const base=bases.get(key);if(!base)continue;
      line=document.createElementNS('http://www.w3.org/2000/svg','line');
      ['x1','y1','x2','y2','stroke'].forEach(name=>{const value=base.getAttribute(name);if(value!=null)line.setAttribute(name,value)});
      line.setAttribute('vector-effect','non-scaling-stroke');line.classList.add('sky-chart-configuration-line');
      line.dataset.configurationRelation=relationIndex(edge)||'';line.dataset.configurationKey=key;
      const row=edge?.row;if(row){line.dataset.relationIndex=String(row.dataset.relationIndex||'');line.dataset.leftSky=String(row.dataset.leftSky||'');line.dataset.rightSky=String(row.dataset.rightSky||'');line.dataset.leftPlacement=String(row.dataset.leftPlacement||'');line.dataset.rightPlacement=String(row.dataset.rightPlacement||'')}
      line._configurationPatterns=new Set();linesByEdge.set(key,line);layer.appendChild(line);
    }
    line._configurationPatterns.add(pattern.key);
  }
  const selectedCount=configurationScopes().reduce((sum,scope)=>sum+configurationState[scope].size,0);
  document.documentElement.dataset.skyConfigurationSelection=String(selectedCount);
  applyConfigurationFocusComposition();
}
let configurationFocusState={active:false,indexes:new Set()};
let configurationWheelState={active:false,indexes:new Set()};
function patternMatchesIndexes(pattern,indexes){
  if(!indexes)return true;
  return pattern.edges.some(edge=>{const index=relationIndex(edge);return index&&indexes.has(index)});
}
function survivingConfigurationPatterns(){
  const focusIndexes=configurationFocusState.active?configurationFocusState.indexes:null;
  const wheelIndexes=configurationWheelState.active?configurationWheelState.indexes:null;
  if(!focusIndexes&&!wheelIndexes)return null;
  return new Set(selectedPatternsForVisibility().filter(pattern=>patternMatchesIndexes(pattern,focusIndexes)&&patternMatchesIndexes(pattern,wheelIndexes)).map(pattern=>pattern.key));
}
function applyConfigurationFocusComposition(){
  const layer=document.querySelector('[data-layer="configurations"]');if(!layer)return;
  const surviving=survivingConfigurationPatterns(),active=!!surviving;
  layer.classList.toggle('has-focus-composition',active);
  layer.querySelectorAll('.sky-chart-configuration-line').forEach(line=>{
    const patternKeys=line._configurationPatterns||new Set(),keep=!active||[...patternKeys].some(key=>surviving.has(key));
    line.classList.toggle('is-focus-kept',!!keep);
    line.classList.toggle('is-focus-muted',active&&!keep);
  });
}
function receiveConfigurationFocus(event){
  const detail=event?.detail||{},active=detail.active===true;
  configurationFocusState={active,indexes:new Set(active?(detail.relationshipIndexes||[]).map(String):[])};
  applyConfigurationFocusComposition();
}
function receiveConfigurationWheelFilter(event){
  const detail=event?.detail||{},state=detail.state||null,active=!!state;
  configurationWheelState={active,indexes:new Set(active?(detail.relationshipIndexes||[]).map(String):[])};
  applyConfigurationFocusComposition();
}
function clearPeerHighlight(){
  document.querySelectorAll('.sky-foundation-relationship-row.is-configuration-peer,.sky-foundation-relationship-row.is-configuration-hover-source').forEach(row=>row.classList.remove('is-configuration-peer','is-configuration-hover-source'));
  document.querySelectorAll('.sky-chart-configuration-line.is-configuration-peer-line').forEach(line=>line.classList.remove('is-configuration-peer-line'));
  document.querySelector('[data-layer="configurations"]')?.classList.remove('is-peer-hover');
}
function highlightPeers(row){
  const related=patternsForNode(row);if(!related.length){clearPeerHighlight();return}
  const keys=new Set();related.forEach(pattern=>pattern.edges.forEach(edge=>keys.add(edgeNodeKey(edge))));
  clearPeerHighlight();
  const layer=document.querySelector('[data-layer="configurations"]');layer?.classList.add('is-peer-hover');
  layer?.querySelectorAll('.sky-chart-configuration-line').forEach(line=>line.classList.toggle('is-configuration-peer-line',keys.has(String(line.dataset.configurationKey||''))));
}
function setSelection(scope,type,checked){
  setConfigCells(scope,type,checked);saveConfigurationState();syncConfigInputs();renderOverlay();renderResultsPanel();
  const matrix=configurationMatrix();
  window.dispatchEvent(new CustomEvent('relphi:sky-configuration-selection-changed',{detail:{matrix,selectedPatterns:selectedPatternsForVisibility().map(pattern=>pattern.key)}}));
}
function refresh(){queued=false;if(applying)return;applying=true;try{
  ceilingPatterns=null;
  const result=detect();patterns=result.patterns;inevitablePatterns=!learnMode()&&!window.RelphiSkyAspectEligibility.inevitableEnabled()?detect(true).patterns:patterns;renderConfigurationSection();renderResultsPanel();
  window.RelphiAspectConfigurations=Object.freeze({
    selectFromWheel,clearWheelSelection,refreshConstituentFocus,types:TYPES,patterns:patterns.slice(),harmonicWindow:result.graph.windowValue,refresh:schedule,participates,
    selectedPatterns:()=>selectedPatternsForVisibility().slice(),matrix:()=>configurationMatrix(),scopeForPattern:patternScope,signTypes:()=>[...configurationState.signs]
  });
  renderOverlay();if(openConfigurationTile?.__configurationSelectedPattern&&!document.querySelector(".sky-foundation-wheel.has-locked-isolation"))highlightPattern(openConfigurationTile.__configurationSelectedPattern);window.dispatchEvent(new CustomEvent('relphi:sky-configurations-detected',{detail:{patterns:patterns.slice(),harmonicWindow:result.graph.windowValue}}))
}finally{applying=false}}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(refresh)}
function handleChange(event){const input=event.target.closest?.('[data-configuration-scope][data-configuration-type]');if(!input)return;event.stopPropagation();setSelection(input.dataset.configurationScope,input.dataset.configurationType,input.checked)}
function start(){
  document.addEventListener('change',handleChange,true);
  window.addEventListener('relphi:sky-results-view-changed',event=>{if(event.detail?.view==='relationships'){clearPatternHighlight();clearPeerHighlight()}});
  window.addEventListener('relphi:sky-experience-changed',schedule);
  // Display changes are applied in place by the shared relationship display owner.
  window.addEventListener('relphi:sky-filter-wheel-focus-changed',receiveConfigurationFocus);
  window.addEventListener('relphi:sky-foundation-filter-changed',receiveConfigurationWheelFilter);
  window.addEventListener('relphi:sky-foundation-clear-selection',()=>{
    clearWheelSelection();
    clearPatternHighlight();
    clearPeerHighlight();
    requestAnimationFrame(()=>{clearPatternHighlight();clearPeerHighlight()});
  });
  window.addEventListener('relphi:relationship-row-hover',event=>{const row=event.detail?.row;if(row)highlightPeers(row);else clearPeerHighlight()});
  ['relphi:sky-inevitable-changed','relphi:sky-aspect-filter-rendered','relphi:sky-foundation-ready','relphi:sky-intrasky-relationships-ready','relphi:sky-intrasky-b-relationships-ready','relphi:sky-harmonic-window-visibility-changed','relphi:sky-orb-limit-changed','relphi:sky-b-removed','relphi:sky-b-restored','relphi:saved-sky-loaded'].forEach(name=>window.addEventListener(name,schedule));
  new MutationObserver(records=>{
    const relevant=records.some(record=>{
      // Embedded tiles are projections, not graph inputs. Never rebuild on their mutations.
      if(!record.target.closest?.('#skyFoundationRelationshipList'))return false;
      if(record.type==='attributes')return record.target instanceof Element&&record.target.matches('.sky-foundation-relationship-row');
      if(record.type!=='childList')return false;
      return [...record.addedNodes,...record.removedNodes].some(node=>node instanceof Element&&(node.matches?.('.sky-foundation-relationship-row')||node.querySelector?.('.sky-foundation-relationship-row')));
    });
    if(relevant)schedule();
  }).observe(document.getElementById('skyFoundationRoot')||document.body,{
    childList:true,
    subtree:true,
    attributes:true,
    attributeFilter:['data-aspect','data-left-placement','data-right-placement','data-left-sky','data-right-sky','data-relationship-mode','data-phase-error','data-source-orb','data-harmonic-order','data-left-house','data-right-house','data-left-sign','data-right-sign']
  });
  schedule();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();