// Inline relationship reveal v8: isolated geometry works for A↔B, A↔A, and B↔B.
// Endpoint colors, cards, context, and record lookup follow each row's explicit sky ownership.
// The relationship controller owns both desktop click and completed mobile touch activation.
(function(){
'use strict';
if(window.__relphiInlineRelationshipV8)return;
window.__relphiInlineRelationshipV1=true;
window.__relphiInlineRelationshipV2=true;
window.__relphiInlineRelationshipV3=true;
window.__relphiInlineRelationshipV4=true;
window.__relphiInlineRelationshipV5=true;
window.__relphiInlineRelationshipV6=true;
window.__relphiInlineRelationshipV7=true;
window.__relphiInlineRelationshipV8=true;

const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
const COLORS={A:'#c9211e',B:'#2462d0'};
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const ASPECT_NAMES={conjunction:'Conjunction','semi-sextile':'Semi-Sextile',octile:'Octile',sextile:'Sextile',quintile:'Quintile',square:'Square',trine:'Trine','tri-octile':'Tri-Octile','bi-quintile':'Bi-Quintile',quincunx:'Quincunx',opposition:'Opposition'};
const PLACEMENT_REFERENTS={sun:'identity, vitality, and conscious purpose',moon:'feelings, instincts, memory, and emotional needs',mercury:'thought, perception, language, and communication',venus:'values, attraction, affection, pleasure, and relating',mars:'drive, assertion, desire, conflict, and action',jupiter:'growth, confidence, meaning, opportunity, and expansion',saturn:'structure, limits, responsibility, time, and commitment',uranus:'freedom, disruption, originality, awakening, and change',neptune:'imagination, sensitivity, surrender, ideals, and vision',pluto:'power, depth, compulsion, elimination, and transformation',chiron:'wounding, healing intelligence, and the capacity to guide healing',asc:'the way a person enters life and is immediately perceived',dsc:'the way a person meets partners and encounters the other',mc:'public direction, vocation, visibility, and the role a person grows toward',ic:'roots, home, private foundations, and inherited belonging','north-node':'growth through unfamiliar experience and developing capacity','south-node':'familiar patterns, inherited capacity, and the known path',lilith:'instinctive autonomy, refusal, exile, and uncompromised desire','part-of-fortune':'the meeting place of body, feeling, circumstance, and ease',vertex:'encounters that feel consequential or outside ordinary control','anti-vertex':'what becomes accessible through the back door'};
const ASPECT_REFERENTS={conjunction:'the two functions operate together','semi-sextile':'neighboring functions accommodate one another',octile:'focused friction and adjustment',sextile:'a cooperative opening activated through participation',quintile:'creative pattern-making and specialized skill',square:'activating pressure and development',trine:'low-resistance exchange','tri-octile':'accumulated friction and redirection','bi-quintile':'refined creative pattern-making',quincunx:'continuing adjustment and translation',opposition:'awareness through polarity, contrast, and exchange'};
const DECANS=[[['two_of_wands','Two of Wands'],['three_of_wands','Three of Wands'],['four_of_wands','Four of Wands']],[['five_of_pentacles','Five of Pentacles'],['six_of_pentacles','Six of Pentacles'],['seven_of_pentacles','Seven of Pentacles']],[['eight_of_swords','Eight of Swords'],['nine_of_swords','Nine of Swords'],['ten_of_swords','Ten of Swords']],[['two_of_cups','Two of Cups'],['three_of_cups','Three of Cups'],['four_of_cups','Four of Cups']],[['five_of_wands','Five of Wands'],['six_of_wands','Six of Wands'],['seven_of_wands','Seven of Wands']],[['eight_of_pentacles','Eight of Pentacles'],['nine_of_pentacles','Nine of Pentacles'],['ten_of_pentacles','Ten of Pentacles']],[['two_of_swords','Two of Swords'],['three_of_swords','Three of Swords'],['four_of_swords','Four of Swords']],[['five_of_cups','Five of Cups'],['six_of_cups','Six of Cups'],['seven_of_cups','Seven of Cups']],[['eight_of_wands','Eight of Wands'],['nine_of_wands','Nine of Wands'],['ten_of_wands','Ten of Wands']],[['two_of_pentacles','Two of Pentacles'],['three_of_pentacles','Three of Pentacles'],['four_of_pentacles','Four of Pentacles']],[['five_of_swords','Five of Swords'],['six_of_swords','Six of Swords'],['seven_of_swords','Seven of Swords']],[['eight_of_cups','Eight of Cups'],['nine_of_cups','Nine of Cups'],['ten_of_cups','Ten of Cups']]];
const ALIAS={rising:'asc',ascendant:'asc',ac:'asc',descendant:'dsc',dc:'dsc',midheaven:'mc','imum coeli':'ic',imumcoeli:'ic',vx:'vertex','anti vertex':'anti-vertex','anti-vertex':'anti-vertex',antivertex:'anti-vertex',avx:'anti-vertex','north node':'north-node',node:'north-node','true node':'north-node','south node':'south-node',fortune:'part-of-fortune','part of fortune':'part-of-fortune',pof:'part-of-fortune'};
let openRow=null;
let touchGesture=null;
let suppressClickRow=null;
let suppressWalkAction=null;
let suppressClickAt=0;
const cardArtWarmups=new Map();

const norm=n=>((Number(n)%360)+360)%360;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
function read(k){try{return JSON.parse(window.RelphiSkyWorkingStorage.getItem(k)||'null')}catch(_){return null}}
function source(p){const x=[p?.placements,p?.positions,p?.points,p?.bodies].find(v=>v&&typeof v==='object')||p||{};return Array.isArray(x)?x.map((v,i)=>[String(v?.name||v?.id||i),v]):Object.entries(x)}
function lon(x){return window.RelphiSkyCoordinatePrecision.longitude(x)}
function canonical(k,x){const r=window.RelphiGlyphRegistry;for(const c of [x?.glyphId,x?.id,x?.name,x?.label,x?.body,x?.planet,x?.point,k]){if(!c)continue;const raw=String(c).trim(),e=r?.resolve?.(ALIAS[raw.toLowerCase()]||raw)||r?.get?.(ALIAS[raw.toLowerCase()]||raw);if(e)return e}return null}
function rowSky(row,side){const explicit=row.dataset[side==='left'?'leftSky':'rightSky'];if(explicit==='A'||explicit==='B')return explicit;const mode=row.dataset.relationshipMode||'A-B';if(mode==='A-A')return'A';if(mode==='B-B')return'B';return side==='left'?'A':'B'}
function find(slot,id,row,side){
  if(row?.dataset?.learnRelationship==='true'){
    const index=SIGNS.findIndex(name=>name.toLowerCase()===String(id).toLowerCase());
    if(index<0)return null;
    return{id:SIGNS[index].toLowerCase(),entry:{id:SIGNS[index].toLowerCase(),name:SIGNS[index]},value:index*30+15,sky:slot,house:null,learn:true};
  }
  for(const[k,x]of source(read(KEYS[slot]))){if(!x||typeof x!=='object'||Array.isArray(x))continue;const e=canonical(k,x),v=lon(x);if(e?.id===id&&Number.isFinite(v)){const h=Number(row.dataset[side==='left'?'leftHouse':'rightHouse']);return{id:e.id,entry:e,value:v,sky:slot,house:Number.isFinite(h)&&h>0?h:null}}}return null}
function relation(row){const leftSky=rowSky(row,'left'),rightSky=rowSky(row,'right'),l=find(leftSky,row.dataset.leftPlacement,row,'left'),r=find(rightSky,row.dataset.rightPlacement,row,'right');if(!l||!r)return null;return{left:l,right:r,aspect:String(row.dataset.aspect||''),orb:Number(row.dataset.sourceOrb||0)}}
function card(rec){
  if(rec.learn){
    const sign=SIGNS[Math.floor(norm(rec.value)/30)],card=window.RelphiSkyFoundationInteractions?.learnSignContext(Math.floor(norm(rec.value)/30))?.card;
    if(!card)throw new Error('Zodiac Major Arcana correspondence unavailable for '+sign);
    return card;
  }
  const v=norm(rec.value),s=Math.floor(v/30),d=Math.floor(v-s*30),[id,title]=DECANS[s][Math.min(2,Math.floor(d/10))];return{id,title,image:`assets/tarot/rws-export/${id}.webp`};
}
function warmCardArt(src){const key=String(src||'');if(!key)return Promise.resolve();const existing=cardArtWarmups.get(key);if(existing)return existing.ready;const image=new Image();image.decoding='async';let settle;const loaded=new Promise(resolve=>{settle=resolve});image.addEventListener('load',settle,{once:true});image.addEventListener('error',settle,{once:true});image.src=key;const ready=typeof image.decode==='function'?image.decode().catch(()=>loaded):loaded;cardArtWarmups.set(key,{image,ready});return ready}
function warmCurrentCardArt(){const paths=new Set();['A','B'].forEach(slot=>{for(const[,x]of source(read(KEYS[slot]))){if(!x||typeof x!=='object'||Array.isArray(x))continue;const v=lon(x);if(Number.isFinite(v))paths.add(card({value:v}).image)}});paths.forEach(warmCardArt)}
function point(v,r=48){const a=(norm(v)-180)*Math.PI/180;return{x:60+r*Math.cos(a),y:60+r*Math.sin(a)}}
function position(rec){const p=window.RelphiSkyCoordinatePrecision.format(rec.value);return{sign:p.sign,degree:p.degree,minute:p.minute,second:p.second,label:p.text}}
function tarotHref(cardId){const params=new URLSearchParams();params.set('card',cardId);const ref=new URLSearchParams(location.search).get('ref');if(ref)params.set('ref',ref);return`tarot.html?${params.toString()}`}
function wheelMarkup(rel){const a=point(rel.left.value),b=point(rel.right.value),leftColor=COLORS[rel.left.sky]||COLORS.A,rightColor=COLORS[rel.right.sky]||COLORS.B;return `<div class="inline-rel-wheel"><div class="inline-rel-wheel-stage"><svg viewBox="0 0 120 120" aria-label="Isolated relationship"><circle cx="60" cy="60" r="48" class="inline-rel-ring"/><line x1="60" y1="60" x2="${a.x}" y2="${a.y}" class="inline-rel-radius" style="stroke:${leftColor}"/><line x1="60" y1="60" x2="${b.x}" y2="${b.y}" class="inline-rel-radius" style="stroke:${rightColor}"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="inline-rel-aspect"/><g class="inline-rel-point-layer" aria-hidden="true"><circle cx="${a.x}" cy="${a.y}" r="5.4" class="inline-rel-point" style="fill:${leftColor};stroke:${leftColor}"/><circle cx="${b.x}" cy="${b.y}" r="5.4" class="inline-rel-point" style="fill:${rightColor};stroke:${rightColor}"/></g></svg></div>${rel.left.learn?'':`<div class="inline-rel-orb"><span style="--orb:${Math.min(1,rel.orb)}"></span><strong>${rel.orb.toFixed(2)}°</strong></div>`}</div>`}
function cardMarkup(slot,c,label=window.RelphiSkyStartupMode?.compareMode()?'Sky '+slot:''){const href=tarotHref(c.id);return `<a class="inline-rel-card sky-${slot.toLowerCase()}" data-inline-ledger="${esc(c.id)}" href="${esc(href)}" style="text-decoration:none" aria-label="Open full ${esc(c.title)} Tarot Ledger entry"><small>${esc(label)}</small><span class="inline-rel-card-art"><img loading="lazy" decoding="async" src="${esc(c.image)}" alt="${esc(c.title)}"></span><b>${esc(c.title)}</b></a>`}
function compatibilityMarkup(row){
  const result=window.RelphiRelationshipSort?.compatibilityBreakdown?.(row);
  if(!result)return '';
  const points=n=>n>0?'+'+n:String(n).replace('-', '−');
  const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const left=signs[Number(row.dataset.leftSign)]||'First sign',right=signs[Number(row.dataset.rightSign)]||'Second sign';
  const lh=row.dataset.leftHouse,rh=row.dataset.rightHouse;
  const subjects={'sign pair':left+' / '+right,'first sign and house':left+' / House '+lh,'second sign and house':right+' / House '+rh,'first sign and other house':left+' / House '+rh,'second sign and other house':right+' / House '+lh};
  const names=Object.keys(subjects).sort((a,b)=>b.length-a.length);
  function label(key){
    const prefix=names.find(name=>key.startsWith(name+' '));
    if(prefix)return subjects[prefix]+' · '+key.slice(prefix.length+1);
    return key.replace(/^first /,left+' · ').replace(/^second /,right+' · ');
  }
  const rows=result.entries.map(e=>'<tr><th scope="row">'+esc(label(e.criterion))+'</th><td data-compatibility-points="'+e.points+'">'+points(e.points)+'</td></tr>').join('');
  return '<details class="sky-relationship-compatibility"><summary><span>Compatibility Score</span><strong>'+points(result.total)+'</strong></summary><p class="sky-relationship-compatibility-total"><span>Support '+points(result.support)+'</span><span>Challenge '+points(-result.challenge)+'</span><strong>Net '+points(result.total)+'</strong></p><table><thead><tr><th>Criterion</th><th>Points</th></tr></thead><tbody>'+rows+'</tbody></table><p class="sky-relationship-compatibility-note">House archetype and ruler affinities are Relphi teaching correspondences.</p></details>';
}
function contextMarkup(rel){const lp=position(rel.left),rp=position(rel.right);if(rel.left.learn){
  const pair=window.RelphiSkyFoundationInteractions?.learnPairContext(Math.floor(norm(rel.left.value)/30),Math.floor(norm(rel.right.value)/30));if(!pair)return '';
  return '<div class="inline-rel-house-context"><span>'+esc(pair.left.name)+' · House '+pair.left.house+'</span><span>'+esc(pair.right.name)+' · House '+pair.right.house+'</span></div><p class="sky-learn-pair-reading">'+esc(pair.sentence)+'</p><table class="sky-learn-pair-qualities"><thead><tr><th>Modality</th><th>Polarity</th><th>Element</th><th>Adjacent</th></tr></thead><tbody><tr><td>'+pair.modality+'</td><td>'+pair.polarity+'</td><td>'+pair.element+'</td><td>'+pair.adjacent+'</td></tr></tbody></table>';
}return `<div class="inline-rel-house-context"><span>${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.left.sky}'s `:''}${esc(rel.left.entry.name)}${window.RelphiSkyRetrograde?.forPlacement?.(rel.left.sky,rel.left.id)?' Rx':''} · ${esc(lp.sign)} ${esc(lp.label)}${rel.left.house?` · H${rel.left.house}`:''}</span><span>${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.right.sky}'s `:''}${esc(rel.right.entry.name)}${window.RelphiSkyRetrograde?.forPlacement?.(rel.right.sky,rel.right.id)?' Rx':''} · ${esc(rp.sign)} ${esc(rp.label)}${rel.right.house?` · H${rel.right.house}`:''}</span></div><div class="inline-rel-timing-slot" data-inline-relationship-timing></div>`}
function revealInfo(rel,field){if(rel.left.learn&&field==='left')return{name:rel.left.entry.name,referent:'Zodiac sign',color:COLORS.A};if(rel.left.learn&&field==='right')return{name:rel.right.entry.name,referent:'Zodiac sign',color:COLORS.B};if(field==='left')return{name:`${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.left.sky}'s `:''}${rel.left.entry.name}${window.RelphiSkyRetrograde?.forPlacement?.(rel.left.sky,rel.left.id)?' Rx':''}`,referent:PLACEMENT_REFERENTS[rel.left.id]||`a calculated placement${window.RelphiSkyStartupMode?.compareMode()?' in Sky '+rel.left.sky:''}`,color:COLORS[rel.left.sky]};if(field==='right')return{name:`${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.right.sky}'s `:''}${rel.right.entry.name}${window.RelphiSkyRetrograde?.forPlacement?.(rel.right.sky,rel.right.id)?' Rx':''}`,referent:PLACEMENT_REFERENTS[rel.right.id]||`a calculated placement${window.RelphiSkyStartupMode?.compareMode()?' in Sky '+rel.right.sky:''}`,color:COLORS[rel.right.sky]};const name=ASPECT_NAMES[rel.aspect]||rel.aspect;return{name,referent:ASPECT_REFERENTS[rel.aspect]||'a measured relationship between the two placements',color:'var(--relationship-stripe,#777)'}}
function walkthroughMarkup(){
  return '<section class="inline-rel-walkthrough" aria-label="Relationship walkthrough"><button type="button" data-inline-walk="start">Walk through relationship</button><div data-inline-walk-content hidden><div class="inline-rel-walk-heading"><strong data-inline-walk-title></strong><button type="button" data-inline-walk="exit" aria-label="Exit walkthrough">×</button></div><p data-inline-walk-description role="status" aria-live="polite"></p><div class="inline-rel-walk-nav"><button type="button" data-inline-walk="back" aria-label="Previous step">‹</button><span data-inline-walk-count></span><button type="button" data-inline-walk="next" aria-label="Next step">›</button></div></div></section>';
}
function endpointWalkthrough(rel,field,row){
  const rec=rel[field],info=revealInfo(rel,field),api=window.RelphiSkyFoundationInteractions;
  if(rec.learn){
    const c=api?.learnSignContext(Math.floor(norm(rec.value)/30));
    return{title:info.name,description:c?c.description+' Ruler: '+c.ruler+'. House '+c.house+': '+c.field+'.':info.referent};
  }
  const coord=position(rec),endpoint=api?.relationshipEndpoint(rec.sky,rec.id),vocab=window.RelphiSkyVocab;
  const sign=vocab?.describeFocus('sign',Math.floor(norm(rec.value)/30));
  const house=rec.house?vocab?.describeFocus('house',rec.house):null;
  const ruled=endpoint?.ruledHouses;
  const role=ruled?.length?' Governs '+ruled.map(n=>'House '+n).join(' and ')+'.':'';
  return{title:info.name,description:info.name+' signifies '+info.referent+'. '+coord.sign+' '+coord.label+(sign?.description?' — '+sign.description:'')+'. '+(rec.house?'House '+rec.house+(house?.description?' — '+house.description:'')+'.':'House unknown. ')+role};
}
function walkthroughStep(rel,row,step){
  if(step===0||step===1)return endpointWalkthrough(rel,step===0?'left':'right',row);
  const aspect=revealInfo(rel,'aspect'),harmonic=window.RelphiHarmonicOrb,def=harmonic?.byId(rel.aspect);
  const distance=Math.abs(((rel.left.value-rel.right.value+180)%360+360)%360-180);
  if(step===2){
    const metrics=def?harmonic.metrics(distance,def,harmonic.getWindow()):null;
    const geometry=rel.left.learn?'The two signs are separated by '+distance.toFixed(0)+'° by sign.':row.dataset.bySignOnly==='true'?'This relationship qualifies by sign; it is not an exact harmonic match.':metrics?'Actual separation '+distance.toFixed(2)+'°; ideal '+def.angle+'°. Harmonic phase deviation '+metrics.phaseError.toFixed(2)+'°; Harmonic Window '+metrics.masterWindow.toFixed(2)+'°.':'Actual separation '+distance.toFixed(2)+'°.';
    return{title:aspect.name,description:geometry+' Interpretive principle: '+aspect.referent+'.'};
  }
  if(rel.left.learn){
    const pair=window.RelphiSkyFoundationInteractions?.learnPairContext(Math.floor(norm(rel.left.value)/30),Math.floor(norm(rel.right.value)/30));
    return{title:'Bring it together',description:pair?.sentence||aspect.referent};
  }
  const left=revealInfo(rel,'left'),right=revealInfo(rel,'right');
  const context=rec=>{const house=rec.house?window.RelphiSkyVocab?.describeFocus('house',rec.house):null;return house?.name||position(rec).sign};
  const api=window.RelphiSkyFoundationInteractions;
  const saturn=rel.left.id==='saturn'?rel.left:rel.right.id==='saturn'?rel.right:null;
  const other=saturn===rel.left?rel.right:rel.left;
  const qualifies=saturn&&saturn.sky===other.sky&&rel.aspect==='square'&&row.dataset.bySignOnly!=='true'&&api?.relationshipEndpoint(other.sky,other.id)?.ruledHouses?.includes(11);
  const rule=qualifies?' Discovery rule: '+left.name+' '+aspect.name.toLowerCase()+' '+right.name+' matches Saturn square ruler of XI. This can symbolize tension or maturation around friendship and community.':'';
  return{title:'Bring it together',description:left.name+' ('+left.referent+') in '+context(rel.left)+' relates to '+right.name+' ('+right.referent+') in '+context(rel.right)+': '+aspect.referent+'.'+rule+' Consider how these two functions interact in the moment rather than treating the relationship as a fixed outcome.'};
}
function syncWalkthrough(){
  const row=openRow;
  if(!row?.isConnected)return;
  const detail=row.querySelector(':scope>.inline-rel-detail'),panel=detail?.querySelector('.inline-rel-walkthrough');
  if(!panel)return;
  const step=window.RelphiSkyFoundationInteractions?.relationshipWalkthroughStep(row);
  const active=Number.isInteger(step),content=panel.querySelector('[data-inline-walk-content]'),start=panel.querySelector('[data-inline-walk="start"]');
  start.hidden=active;content.hidden=!active;
  // Retain the original isolated view for normal inspection, not for the guide.
  const visual=detail.querySelector('.inline-rel-visual');if(visual)visual.hidden=active;
  document.getElementById('skyFoundationComparison')?.classList.toggle('has-relationship-walkthrough',active);
  if(!active)return;
  const rel=relation(row);if(!rel)return;
  const info=walkthroughStep(rel,row,step);
  const setText=(selector,value)=>{const node=panel.querySelector(selector);if(node.textContent!==value)node.textContent=value};
  setText('[data-inline-walk-title]',info.title);
  setText('[data-inline-walk-description]',info.description);
  setText('[data-inline-walk-count]',(step+1)+' / 4');
  panel.querySelector('[data-inline-walk="back"]').disabled=step===0;
  panel.querySelector('[data-inline-walk="next"]').disabled=step===3;
}
function activateWalkthrough(row,action){
  const api=window.RelphiSkyFoundationInteractions,step=api?.relationshipWalkthroughStep(row);
  const next=action==='start'?0:action==='exit'?null:action==='back'?Math.max(0,(step??0)-1):Math.min(3,(step??0)+1);
  api?.setRelationshipWalkthrough(row,next);syncWalkthrough();
  if(action==='start')row.querySelector('[data-inline-walk="next"]')?.focus({preventScroll:true});
  if(action==='exit')row.querySelector('[data-inline-walk="start"]')?.focus({preventScroll:true});
}
function clearReveal(row){if(!row)return;delete row.dataset.inlineRevealField;delete row.dataset.inlineRevealLevel;const reveal=row.querySelector(':scope>.inline-rel-detail>.inline-rel-top-reveal');if(reveal){reveal.hidden=true;reveal.textContent='';reveal.removeAttribute('style');delete reveal.dataset.level;delete reveal.dataset.field}}
function cycleReveal(row,field){const rel=relation(row),reveal=row.querySelector(':scope>.inline-rel-detail>.inline-rel-top-reveal');if(!rel||!reveal)return;const sameField=row.dataset.inlineRevealField===field,current=sameField?row.dataset.inlineRevealLevel:'',next=current===''?'name':current==='name'?'referent':'';if(!next){clearReveal(row);return}const info=revealInfo(rel,field);row.dataset.inlineRevealField=field;row.dataset.inlineRevealLevel=next;reveal.dataset.field=field;reveal.dataset.level=next;reveal.style.setProperty('--reveal-color',info.color);reveal.textContent=next==='name'?info.name:info.referent;reveal.hidden=false}
function fieldFromTopGlyph(node){if(node?.classList.contains('sky-foundation-relationship-glyph--left'))return'left';if(node?.classList.contains('sky-foundation-relationship-glyph--right'))return'right';if(node?.classList.contains('sky-foundation-relationship-glyph--aspect'))return'aspect';return''}
function decorateTopReveal(row){const fields=[['left','.sky-foundation-relationship-glyph--left'],['aspect','.sky-foundation-relationship-glyph--aspect'],['right','.sky-foundation-relationship-glyph--right']];fields.forEach(([field,selector])=>{const node=row.querySelector(selector);if(!node)return;node.dataset.inlineTopReveal=field;node.setAttribute('title','Tap to reveal name, then meaning')})}
async function writeInlineClipboard(text){
  let ok=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch(_){}
  if(!ok){
    const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');
    Object.assign(area.style,{position:'fixed',left:'-10000px',top:'0',opacity:'0'});
    document.body.appendChild(area);area.select();
    try{ok=document.execCommand('copy')}catch(_){}
    area.remove();
  }
  return ok;
}
function serializeExpandedRelationship(row,rel){
  const lp=position(rel.left),rp=position(rel.right),aspectName=ASPECT_NAMES[rel.aspect]||rel.aspect;
  const left=`${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.left.sky}'s `:''}${rel.left.entry.name}${window.RelphiSkyRetrograde?.forPlacement?.(rel.left.sky,rel.left.id)?' Rx':''}`+' · '+lp.sign+' '+lp.label+(rel.left.house?' · H'+rel.left.house:'');
  const right=`${window.RelphiSkyStartupMode?.compareMode()?`Sky ${rel.right.sky}'s `:''}${rel.right.entry.name}${window.RelphiSkyRetrograde?.forPlacement?.(rel.right.sky,rel.right.id)?' Rx':''}`+' · '+rp.sign+' '+rp.label+(rel.right.house?' · H'+rel.right.house:'');
  const lines=rel.left.learn?[rel.left.entry.name,aspectName+' by sign',rel.right.entry.name]:[left,aspectName+' · '+rel.orb.toFixed(2)+'°',right];
  const detail=row.querySelector(':scope>.inline-rel-detail');
  if(detail){
    const timing=detail.querySelector('.inline-rel-transit-window');
    if(timing&&!timing.hidden){
      for(const line of timing.querySelectorAll('.inline-rel-transit-row')){
        if(line.hidden)continue;
        const label=line.querySelector('b')?.textContent?.trim(),value=line.querySelector('span')?.textContent?.trim();
        if(label&&value)lines.push(label+' · '+value);
      }
    }
    const cards=[...detail.querySelectorAll('.inline-rel-card')].map(card=>card.querySelector('b')?.textContent?.trim()).filter(Boolean);
    if(cards.length)lines.push('Tarot · '+cards.join(' ↔ '));
    const score=window.RelphiRelationshipSort?.compatibilityBreakdown?.(row)?.total;
    if(Number.isFinite(score))lines.push('Compatibility Score · '+(score>0?'+'+score:String(score).replace('-','−')));
  }
  return lines.join('\n');
}
function bindInlineTileCopy(row,detail,rel){
  let button=detail.querySelector(':scope>.inline-rel-tile-copy');
  if(!button){
    button=document.createElement('button');
    button.type='button';
    button.className='inline-rel-tile-copy';
    button.textContent='Copy';
    button.setAttribute('aria-label','Copy this expanded relationship');
    detail.prepend(button);
  }
  if(button.dataset.bound)return;
  button.dataset.bound='true';
  button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    const text=serializeExpandedRelationship(row,rel);if(!text)return;
    if(!await writeInlineClipboard(text))return;
    button.textContent='Copied';
    clearTimeout(button.__copyTimer);
    button.__copyTimer=setTimeout(()=>{if(button.isConnected)button.textContent='Copy'},1100);
  });
}
function close(row){document.getElementById('skyFoundationComparison')?.classList.remove('has-relationship-walkthrough');clearReveal(row);window.RelphiSkyFoundationInteractions?.clearRelationshipRow?.(row);const detail=row?.querySelector(':scope>.inline-rel-detail');if(detail)detail.hidden=true;row?.classList.remove('is-inline-expanded');row?.setAttribute('aria-expanded','false')}
function playRelationshipSound(rel){if(rel?.left.learn)void window.RelphiSkyCoreTones?.playRelationship(Math.floor(norm(rel.left.value)/30),Math.floor(norm(rel.right.value)/30))}
function open(row,audible=false,fromWheel=false){if(row?.classList.contains('is-inline-expanded')){close(row);openRow=null;return}if(openRow&&openRow!==row)close(openRow);const rel=relation(row);if(!rel)return;openRow=row;row.classList.add('is-inline-expanded');row.setAttribute('aria-expanded','true');if(audible){if(!fromWheel)window.RelphiSkyFoundationInteractions?.selectRelationshipRow?.(row);playRelationshipSound(rel)}decorateTopReveal(row);const signature=`${rel.left.sky}:${rel.left.id}@${rel.left.value.toFixed(7)}|${rel.aspect}|${rel.right.sky}:${rel.right.id}@${rel.right.value.toFixed(7)}`;let detail=row.querySelector(':scope>.inline-rel-detail');if(detail&&detail.dataset.inlineRelationshipSignature===signature){detail.hidden=false;syncWalkthrough();const previousScore=detail.querySelector('.sky-relationship-compatibility');if(previousScore)previousScore.outerHTML=compatibilityMarkup(row);else detail.insertAdjacentHTML('beforeend',compatibilityMarkup(row));bindInlineTileCopy(row,detail,rel);document.getElementById('skySelectedRelationship')?.setAttribute('hidden','');return}detail?.remove();detail=document.createElement('div');detail.className='inline-rel-detail';detail.dataset.inlineRelationshipSignature=signature;const ca=card(rel.left),cb=card(rel.right);warmCardArt(ca.image);warmCardArt(cb.image);detail.innerHTML=`<div class="inline-rel-top-reveal" role="status" aria-live="polite" hidden></div>${walkthroughMarkup()}<div class="inline-rel-visual">${cardMarkup(rel.left.sky,ca,rel.left.learn?rel.left.entry.name:undefined)}${wheelMarkup(rel)}${cardMarkup(rel.right.sky,cb,rel.right.learn?rel.right.entry.name:undefined)}</div>${contextMarkup(rel)}${compatibilityMarkup(row)}`;row.appendChild(detail);syncWalkthrough();bindInlineTileCopy(row,detail,rel);document.getElementById('skySelectedRelationship')?.setAttribute('hidden','')}
function rowFromTarget(target){return target?.closest?.('.sky-foundation-relationship-row[data-relation-index]')||null}
function touchPointer(event){return event.pointerType==='touch'||event.pointerType==='pen'}
function onPointerDown(event){
  // A new physical gesture can never be the compatibility click for the old one.
  suppressWalkAction=null;
  if(!touchPointer(event))return;
  touchGesture=null;
  const row=rowFromTarget(event.target);if(!row)return;
  const walk=event.target.closest?.('[data-inline-walk]');
  if(walk&&!walk.disabled){touchGesture={id:event.pointerId,row,walk,action:walk.dataset.inlineWalk,x:event.clientX,y:event.clientY,moved:false};return}
  if(event.target.closest?.('.inline-rel-tile-copy,.sky-relationship-compatibility,.inline-rel-walkthrough'))return;
  touchGesture={id:event.pointerId,row,x:event.clientX,y:event.clientY,moved:false};
}
function onPointerMove(event){if(!touchGesture||touchGesture.id!==event.pointerId)return;const dx=event.clientX-touchGesture.x,dy=event.clientY-touchGesture.y;if(Math.hypot(dx,dy)>10)touchGesture.moved=true}
function onPointerCancel(event){if(touchGesture?.id===event.pointerId)touchGesture=null}
function onPointerUp(event){
  if(!touchPointer(event)||!touchGesture||touchGesture.id!==event.pointerId)return;
  const gesture=touchGesture;touchGesture=null;
  if(gesture.moved||event.target.closest?.('[data-inline-ledger]'))return;
  if(gesture.walk){
    // Same completed-touch owner as the tile, but never use the tile toggle
    // for a control gesture. The subsequent compatibility click can target
    // the old button or the enclosing row after the guide changes layout.
    if(gesture.row.isConnected&&gesture.walk.isConnected&&rowFromTarget(event.target)===gesture.row){
      event.preventDefault();event.stopImmediatePropagation();
      suppressWalkAction={row:gesture.row,at:performance.now(),x:event.clientX,y:event.clientY};
      activateWalkthrough(gesture.row,gesture.action);
    }
    return;
  }
  if(event.target.closest?.('.inline-rel-tile-copy,.sky-relationship-compatibility,.inline-rel-walkthrough'))return;
  const row=rowFromTarget(event.target);if(!row||row!==gesture.row)return;
  open(row,true);suppressClickRow=row;suppressClickAt=performance.now();
}
function onClick(event){
  const walk=event.target.closest?.('[data-inline-walk]'),targetRow=rowFromTarget(event.target);
  if(suppressWalkAction&&performance.now()-suppressWalkAction.at<900&&(targetRow===suppressWalkAction.row||Math.hypot(event.clientX-suppressWalkAction.x,event.clientY-suppressWalkAction.y)<28)){
    suppressWalkAction=null;event.preventDefault();event.stopImmediatePropagation();return;
  }
  suppressWalkAction=null;
  if(walk){if(targetRow&&!walk.disabled){event.preventDefault();event.stopImmediatePropagation();activateWalkthrough(targetRow,walk.dataset.inlineWalk)}return}
  // The entire guide region is an independent interaction surface, including
  // its text and padding. Never interpret that region as a row-collapse tap.
  if(event.target.closest?.('.inline-rel-tile-copy,.sky-relationship-compatibility,.inline-rel-walkthrough'))return;
  const row=rowFromTarget(event.target);
  if(row&&row===suppressClickRow&&performance.now()-suppressClickAt<900){event.preventDefault();event.stopImmediatePropagation();suppressClickRow=null;return}
  suppressClickRow=null;
  const ledger=event.target.closest('[data-inline-ledger]');if(ledger){event.stopImmediatePropagation();return}
  const topGlyph=event.target.closest('[data-inline-top-reveal],.sky-foundation-relationship-glyph--left,.sky-foundation-relationship-glyph--aspect,.sky-foundation-relationship-glyph--right'),revealRow=topGlyph?.closest('.sky-foundation-relationship-row.is-inline-expanded');
  if(revealRow){const field=topGlyph.dataset.inlineTopReveal||fieldFromTopGlyph(topGlyph);if(field){event.preventDefault();event.stopImmediatePropagation();cycleReveal(revealRow,field);return}}
  if(row)open(row,true)
}
// Wheel selections use precisely the same tile expansion and Tarot card rendering
// as clicking a Relationships row, but without toggling an already-open tile shut.
window.RelphiInlineRelationship=Object.freeze({
  expand(row,{audible=false}={}){
    if(!row?.matches?.('.sky-foundation-relationship-row[data-relation-index]'))return false;
    // A single controller owns expansion even when selection originates on the wheel.
    if(openRow&&openRow!==row)close(openRow);
    if(!row.classList.contains('is-inline-expanded'))open(row,audible,true);
    else {openRow=row;if(audible)playRelationshipSound(relation(row))}
    return row.classList.contains('is-inline-expanded');
  },
  collapse(){
    if(openRow)close(openRow);
    openRow=null;
  },
  syncWalkthrough,
  selected:()=>openRow
});
document.addEventListener('pointerdown',onPointerDown,{capture:true,passive:true});
document.addEventListener('pointermove',onPointerMove,{capture:true,passive:true});
document.addEventListener('pointerup',onPointerUp,true);
document.addEventListener('pointercancel',onPointerCancel,true);
document.addEventListener('click',onClick,true);
function suppress(){const p=document.getElementById('skySelectedRelationship');if(p)p.hidden=true}
let rowObserver=null;
function initializeRows(root=document){
  root.querySelectorAll?.('.sky-foundation-relationship-row[data-relation-index]').forEach(row=>{
    if(!row.hasAttribute('aria-expanded'))row.setAttribute('aria-expanded',row.classList.contains('is-inline-expanded')?'true':'false');
  });
}
function observeRows(){
  const list=document.getElementById('skyFoundationRelationshipList');
  if(!list||rowObserver)return;
  initializeRows(list);
  rowObserver=new MutationObserver(()=>initializeRows(list));
  rowObserver.observe(list,{childList:true,subtree:false});
}
window.addEventListener('relphi:selected-relationship-rendered',suppress);
window.addEventListener('relphi:sky-foundation-ready',()=>{if(openRow&&!openRow.isConnected){openRow=null;document.getElementById('skyFoundationComparison')?.classList.remove('has-relationship-walkthrough')}warmCurrentCardArt();suppress();observeRows();initializeRows()});
window.addEventListener('relphi:sky-intrasky-relationships-ready',()=>initializeRows());
window.addEventListener('relphi:sky-intrasky-b-relationships-ready',()=>initializeRows());
function start(){warmCurrentCardArt();suppress();observeRows();initializeRows()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();