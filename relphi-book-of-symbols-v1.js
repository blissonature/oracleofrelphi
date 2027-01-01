(function(){'use strict';function init(){
const C=window.RelphiSymbolCatalog,root=document.getElementById('bookCatalog'),workspace=document.getElementById('bookTarotWorkspace');if(!root||!C)return;
const e=C.escape,p=new URLSearchParams(location.search),id=p.get('entry'),q=p.get('q'),collection=p.get('collection'),n=C.get(id),showTarot=C.isTarotRoute();
function breadcrumbMarkup(group,current){
 const parts=[['All Collections',{}]];
 if(group)parts.push([C.groups[group],{collection:group}]);
 if(current)parts.push([current]);
 return '<nav aria-label="Book of Symbols" class="book-path">'+parts.map(([label,params],i)=>
  i===parts.length-1?'<span aria-current="page">'+e(label)+'</span>':'<a href="'+e(C.bookHref(params))+'">'+e(label)+'</a><span aria-hidden="true">›</span>'
 ).join('')+'</nav>';
}
function glyph(n,size=28){return C.symbolGlyph(n,size)}
const categoryCopy={tarot:'Cards and archetypes',planet:'What is at work?',sign:'How is it expressed?',element:'Feelings, passions, thoughts, resources',modality:'Modes of expression',house:'What area of life?',aspect:'How do things relate?',hebrew:'Letters and paths',decan:'Ten-degree divisions'};
const chevron='<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m4 6 4 4 4-4"/></svg>';
function collectionItems(group,list){
 if(group==='tarot')return list.length?'<div class="book-tarot-gallery">'+list.map(n=>'<a href="'+e(C.href(n.id))+'" aria-label="'+e(n.name)+'" class="book-symbol-tile book-tarot-tile">'+C.tarotThumb(n,86,148)+'<span class="book-activation-slot" data-book-card="'+e(n.key)+'"></span></a>').join('')+'</div>':'';
 return list.map(n=>{
 const description=n.group==='planet'?cap(V.planetShort[n.key]||V.placement[n.key]):n.summary;
 if(n.group==='decan'){
  const {sign,ruler,card}=decanMembers(n);
  const face=ruler?'Face ruler · '+ruler.name:'';
  const label=[n.name,face,card?.name].filter(Boolean).join(', ');
  return '<a class="book-symbol-tile book-decan-tile" href="'+e(C.href(n.id))+'" aria-label="'+e(label)+'">'+
   (card?C.tarotThumb(card,36,62):'<span></span>')+
   '<span class="relphi-building-copy"><strong class="relphi-building-value">'+glyph(sign,22)+e(n.name)+'</strong>'+
   '<small><span title="'+e(face)+'">'+glyph(ruler,20)+'</span>'+e(card?.name||description)+'</small></span>'+
   (card?'<span class="book-activation-slot" data-book-card="'+e(card.key)+'"></span>':'')+'</a>';
 }
 return '<a href="'+e(C.href(n.id))+'" aria-label="'+e(n.name)+'" class="book-symbol-tile"><span class="relphi-building-symbol">'+glyph(n,30)+'</span><span class="relphi-building-copy"><strong class="relphi-building-value">'+e(n.name)+'</strong>'+(description?'<small>'+e(description)+'</small>':'')+'</span>'+'</a>';
 }).join('');
}
// Curate identities only. Artwork, ordering and correspondences belong to the catalog.
const samples={
 tarot:['the_moon','the_star','the_sun'],planet:['moon','sun','saturn'],
 sign:['aries','leo','sagittarius'],house:['1','4','7','10'],
 aspect:['square','trine','sextile'],hebrew:['aleph','mem','shin'],
 decan:['aries-1','aries-2','aries-3']
};
function collectionArt(group){
 const members=samples[group]?.map(key=>C.get(group+':'+key)).filter(Boolean)||C.list(group).slice(0,4);
 const art=members.map(n=>{
  if(group==='tarot')return C.tarotThumb(n);
  if(group==='decan'){
   const {card}=decanMembers(n);
   if(card)return '<span>'+C.tarotThumb(card)+'<b>'+n.data.index*10+'°</b></span>';
  }
  return '<span>'+glyph(n,32)+'</span>';
 }).join('');
 return '<span aria-hidden="true" class="book-sample" data-collection="'+e(group)+'">'+art+'</span>';
}
function directoryMarkup(){
 const cats=Object.entries(C.groups).map(([k,v])=>'<a class="relphi-building-tile" href="'+e(C.bookHref({collection:k}))+'">'+collectionArt(k)+'<span class="relphi-building-category-copy"><strong>'+e(v)+'</strong><small>'+e(categoryCopy[k]||'')+'</small></span>'+chevron+'</a>').join('');
 return '<div class="book-index relphi-building-grid book-index--collections">'+cats+'</div>';
}
function browserMarkup(found,scope){
 const palette=scope?collectionItems(scope,found):C.grouped(found).map(g=>'<h3 class="book-palette-heading">'+e(g.label)+'</h3>'+collectionItems(g.group,g.items)).join('');
 return '<section class="book-index book-symbol-list relphi-building-palette'+(scope==='tarot'?' book-tarot-palette':scope==='decan'?' book-decan-palette':scope?'':' book-mixed-palette')+'" aria-label="'+e(scope?C.groups[scope]:'All symbols')+'">'+(palette||'<p class="book-palette-empty">No matching symbols.</p>')+'</section>';
}
// Full entries reuse the shared reference sources rather than a parallel symbol database.
const R=window.RELPHI_SYMBOLIC_REFERENCE,L=window.RELPHI_LOCKED_INTERPRETATIONS?.ingredient_definitions||{},V=window.RelphiPlacementVocab;
const cap=value=>String(value||'').replace(/^./,c=>c.toUpperCase());
const sentence=value=>{const t=cap(value);return t&&/[.!?]$/.test(t)?t:t+'.'};
const symbolLink=node=>'<a class="book-symbol-link" href="'+e(C.href(node.id))+'">'+glyph(node,22)+e(node.name)+'</a>';
function referenceSection(title,body){return body?'<section class="book-reference-section"><h3>'+e(title)+'</h3>'+body+'</section>':''}
function rows(entries){return '<dl class="book-reference-fields">'+entries.filter(([,value])=>value).map(([label,value])=>'<dt>'+e(label)+'</dt><dd>'+e(value)+'</dd>').join('')+'</dl>'}
function dignitySection(n){
 const signNodes=C.list('sign').map(sign=>({sign,condition:R.traditionalCondition(n.name,sign.name)})).filter(x=>x.condition?.statuses.length);
 if(!signNodes.length)return '';
 return referenceSection('Traditional dignities','<div class="book-dignities">'+signNodes.map(({sign,condition})=>{
  const statuses=condition.statuses.map(cap).join(' · '),affairs=condition.mode+' '+condition.element,host=C.get('planet:'+condition.host.toLowerCase());
  return '<article><h4>'+symbolLink(sign)+'</h4><p class="book-dignity-status">'+e(statuses)+'</p><p>'+e(affairs)+(condition.host!==n.name?' · '+(host?symbolLink(host):e(condition.host))+'-ruled':'')+'</p><p>'+e(sign.summary)+'</p></article>';
 }).join('')+'</div>');
}
function planetaryReference(n){
 const p=R.planet(n.name),locked=L[n.key],myth=window.RelphiMythicReference?.find(item=>item.key===n.key);
 if(!p)return '<p>'+e(n.summary)+'</p>';
 const functionSection=referenceSection('Planetary function',rows([['Astrological referent',V.placement[n.key]],['Relphi principle',p.principle],['Operations',p.operations.join(' · ')],['Question',cap(p.question?.focus)]]));
 const motionSection=referenceSection('Motion',rows([['Direct',sentence(p.direct)],['Retrograde',p.retrograde?sentence(p.retrograde):'No retrograde phase.'],['Return to direct motion',p.return?sentence(p.return):'']]));
 const mythSection=myth?referenceSection('Mythic correspondence','<p class="book-myth-realm">'+e(myth.realm)+'</p><div class="book-myth-pair"><article><h4>Greek · '+e(myth.greek)+'</h4><p>'+e(myth.greekdiff)+'</p></article><article><h4>Roman · '+e(myth.roman)+'</h4><p>'+e(myth.romandiff)+'</p></article></div><p><strong>Relphi note:</strong> '+e(myth.relphi)+'</p><p><a href="'+e(myth.creditUrl)+'" target="_blank" rel="noopener">'+e(myth.credit)+'</a></p>'):'';
 const tarotSection=locked?referenceSection('In Tarot',rows([['Symbolic operation',locked.operation],['Interpretive question',cap(locked.question)],['Contribution',sentence(locked.contribution)]])):'';
 return functionSection+motionSection+dignitySection(n)+mythSection+tarotSection;
}
function decanMembers(n){
 const links=C.related(n.id),find=group=>C.get(links.find(r=>C.get(r.id)?.group===group&&!r.derived)?.id);
 return {sign:find('sign'),ruler:find('planet'),card:find('tarot')};
}
function decanReference(n){
 const {sign,ruler,card}=decanMembers(n);
 const signRuler=sign&&C.get('planet:'+sign.data.host.toLowerCase());
 // These are astrological relationships first; the card is a correspondence.
 return '<section class="book-decan-reference" aria-label="Correspondences"><dl class="book-decan-ingredients">'+(sign?'<dt>Sign</dt><dd>'+symbolLink(sign)+'</dd>':'')+(signRuler?'<dt>Sign ruler</dt><dd>'+symbolLink(signRuler)+'</dd>':'')+(ruler?'<dt>Face ruler</dt><dd>'+symbolLink(ruler)+'</dd>':'')+(card?'<dt>Tarot</dt><dd><a class="book-symbol-link" href="'+e(C.href(card.id))+'">'+e(card.name)+'</a></dd>':'')+'</dl>'+(card?'<a class="book-decan-art" href="'+e(C.href(card.id))+'" aria-label="'+e(card.name)+'">'+C.tarotThumb(card,78,134)+'</a>':'')+'</section>';
}
function symbolReference(n){
 if(n.group==='planet')return planetaryReference(n);
 if(n.group==='decan')return decanReference(n);
 const numbers=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
 const ref=n.group==='element'?{air:'air_swords',fire:'fire_wands',water:'water_cups',earth:'earth_pentacles_disks'}[n.key]:n.group==='house'?'house_'+numbers[Number(n.key)]:n.group==='aspect'?'aspect_'+n.key.replace(/-/g,''):n.key;
 const item=['sign','element','house','aspect','hebrew'].includes(n.group)?L[ref]:null;
 return '<p>'+e(n.summary)+'</p>'+(item?referenceSection('Meaning and use',rows([['Operation',item.operation],['Interpretive question',cap(item.question)],['Contribution',sentence(item.contribution)]])):'');
}
const scope=showTarot?'tarot':(n?.group||(Object.hasOwn(C.groups,collection)?collection:''));
const selector=root.querySelector('#bookCollections');
selector.innerHTML='<option value="">All collections</option>'+Object.entries(C.groups).map(([k,v])=>'<option value="'+e(k)+'">'+e(v)+'</option>').join('');
selector.value=scope;
selector.addEventListener('change',()=>{location.href=C.bookHref({...selector.value&&{collection:selector.value},...q&&{q}})});
const searchForm=root.querySelector('#bookSearch'),searchInput=root.querySelector('#oracleCommand'),clearButton=searchForm.querySelector('[data-clear-search-terms]');
const bridge=window.RelphiTarotLedgerBridge;
if(!showTarot)searchInput.value=q||'';
const updateClear=()=>{clearButton.disabled=!searchInput.value.trim()&&!q};
const submit=value=>{
 const val=String(value||'').trim();
 if(showTarot){bridge.runSearch(val);return}
 location.href=C.bookHref(bridge.isCommandSearch(val)?{command:val}:{...scope&&{collection:scope},...val&&{q:val}});
};
updateClear();
searchInput.addEventListener('input',()=>{updateClear();bridge.searchInput(submit)});
searchInput.addEventListener('keydown',event=>{if(event.key==='Escape')bridge.dismissSearchSuggestions()});
searchForm.addEventListener('submit',event=>{event.preventDefault();submit(searchInput.value)});
clearButton.addEventListener('click',()=>{if(showTarot){bridge.clearSearch();return}if(q){location.href=C.bookHref(scope?{collection:scope}:{});return}searchInput.value='';bridge.dismissSearchSuggestions();updateClear();searchInput.focus()});
const out=root.querySelector('#bookContent');workspace.hidden=!showTarot;
const path=root.querySelector('#bookPath');
if(showTarot){
 bridge.setBookPathRenderer(cardName=>{path.innerHTML=breadcrumbMarkup('tarot',cardName||'Results')});
}else path.innerHTML=breadcrumbMarkup(scope,n?.name||(q?'Search results':''));
if(showTarot){out.hidden=true}
else if(n){const list=C.list(n.group),i=list.findIndex(x=>x.id===id);out.innerHTML='<article class="relphi-panel book-entry"><h2>'+glyph(n)+e(n.name)+'</h2>'+symbolReference(n)+(n.group==='decan'?'':C.relatedMarkup(id,{excludeGroups:n.group==='planet'?['sign']:[]}))+(n.group==='planet'?'<p class="book-tool-link"><a class="relphi-button relphi-button--quiet" href="'+e(location.origin)+'/planetaryhours.html?body='+encodeURIComponent(n.name)+'">'+glyph(n,22)+'Where’s the Wanderer · '+e(n.name)+'</a></p>':'')+'<nav class="book-collections" aria-label="Adjacent symbols">'+(i>0?'<a href="'+e(C.href(list[i-1].id))+'">← '+glyph(list[i-1],22)+e(list[i-1].name)+'</a>':'')+(i+1<list.length?'<a href="'+e(C.href(list[i+1].id))+'">'+glyph(list[i+1],22)+e(list[i+1].name)+' →</a>':'')+'</nav></article>'}
else if(scope==='tarot'){
 const packs=bridge.bookSubpacks();
 const active=packs.find(pack=>pack.key===p.get('subpack'));
 const items=q?C.search(q).filter(item=>item.group===scope):C.list(scope);
 const href=key=>e(C.bookHref({collection:scope,...q&&{q},...key&&{subpack:key}}));
 const quick=['majors','aces','courts','pips','wands','cups','swords','pentacles'];
 const link=(key,label)=>'<a href="'+href(key)+'"'+((active?.key||'')===key?' aria-current="true"':'')+'>'+e(label)+'</a>';
 const filters=document.createElement('nav');
 filters.className='book-subpacks';
 filters.setAttribute('aria-label','Tarot subpacks');
 filters.innerHTML=link('','All')+packs.filter(pack=>quick.includes(pack.key)).map(pack=>link(pack.key,pack.label)).join('')+
  '<select aria-label="More subpacks"><option value="">More…</option>'+packs.filter(pack=>!quick.includes(pack.key)).map(pack=>'<option value="'+href(pack.key)+'"'+(pack===active?' selected':'')+'>'+e(pack.label)+'</option>').join('')+'</select>';
 filters.querySelector('select').onchange=event=>{if(event.target.value)location.href=event.target.value};
 path.append(filters);
 out.innerHTML=(q?'<h2>Results for '+e(q)+'</h2>':'')+browserMarkup(active?items.filter(item=>active.test(item.data)):items,scope);
}
else if(q){const found=C.search(q).filter(item=>!scope||item.group===scope);out.innerHTML='<h2>Results for '+e(q)+'</h2>'+browserMarkup(found,scope)}
else out.innerHTML=scope?browserMarkup(C.list(scope),scope):directoryMarkup();
function refreshSkyEvidence(){
 const connector=window.RelphiSkyConnector, slots=out.querySelectorAll('[data-book-card]');
 if(slots.length){
  const activations=new Map((connector?.tarotActivations()||[]).map(a=>[a.cardId,a.hits.filter(h=>h.kind==='decan-card')]));
  const mark=window.RelphiTarotLedgerBridge?.connectedSkyMarkMarkup;
  slots.forEach(slot=>{const html=mark?.(slot.dataset.bookCard,activations.get(slot.dataset.bookCard)||[])||'';if(slot.innerHTML!==html)slot.innerHTML=html;});
 }
 const prior=out.querySelector('.book-sky-evidence');
 prior?.remove();
 if(!id&&!q)return;
 if(!connector)return;
 const section=document.createElement('section');section.className='book-sky-evidence';
 // Aspects belong to Sky Chart, where the active harmonic window, scopes,
 // and Inevitable setting are authoritative. Do not compute a parallel list.
 if(n?.group==='aspect'){
  const skies=connector.connectedEntries();if(!skies.length)return;
  section.innerHTML='<h3>Sky Connector</h3><div class="book-sky-groups">'+skies.map((entry,i)=>{
   const name=entry.sky.name||entry.sky.metadata?.savedSkyName||'Saved sky';
   return '<div class="book-sky-group book-sky-aspect-handoff"><h4>'+e(name)+'</h4><a class="relphi-button relphi-button--quiet book-sky-chart-link" target="_blank" rel="noopener" href="'+e(connector.skyChartHref({i}))+'">Explore in Sky Chart</a></div>';
  }).join('')+'</div>';
 }else{
  const hits=connector.evidence(q,id,{includeAspects:false}).filter(h=>h.placement);
  if(!hits.length)return;
  const groups=new Map();
  hits.forEach(hit=>{
   const p=hit.placement,index=p.i??p.skyIndex??hit.skyIndex;
   if(!groups.has(index))groups.set(index,{name:p.skyName||p.name||'Saved sky',placements:new Map()});
   const group=groups.get(index),key=p.p||p.planet;
   if(!group.placements.has(key))group.placements.set(key,{placement:p,evidence:[]});
   group.placements.get(key).evidence.push(hit);
  });
  const count=[...groups.values()].reduce((sum,g)=>sum+g.placements.size,0);
  section.innerHTML='<h3>Sky Connector · '+count+' '+(count===1?'placement':'placements')+'</h3><p class="book-sky-handoff-hint">Select a placement for aspects in Sky Chart.</p><div class="book-sky-groups">'+[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([index,group])=>{
   const houses=new Map();
   for(const item of group.placements.values()){
    const p=item.placement,h=Number(p.house),house=Number.isInteger(h)&&h>=1&&h<=12?h:0,sign=p.sign||'';
    if(!houses.has(house))houses.set(house,new Map());
    const signs=houses.get(house);
    if(!signs.has(sign))signs.set(sign,[]);
    signs.get(sign).push(item);
   }
   const houseMarkup=[...houses.entries()].sort(([a],[b])=>(a||13)-(b||13)).map(([house,signs])=>{
    const medallion=house?window.RelphiHouseMedallion?.create(house)?.outerHTML||e(house):'';
    const houseHeading=house?'House '+medallion+(V.house[house]?' · '+e(cap(V.house[house])):''):'House unavailable';
    return '<section class="book-sky-house" data-house="'+house+'"><h5>'+houseHeading+'</h5>'+[...signs.entries()].map(([sign,placements])=>{
     const signMeaning=V.sign[sign],signHeading=sign?glyph(C.get('sign:'+sign.toLowerCase()),22)+'<strong>'+e(sign)+'</strong>'+(signMeaning?' emphasizes '+e(signMeaning)+'.':''):'Sign unavailable';
     return '<section class="book-sky-sign"><h6>'+signHeading+'</h6><div class="book-sky-hits">'+placements.map(({placement:p,evidence})=>{
      const url=connector.skyChartHref(p),related=evidence.filter(hit=>hit.cardName);
      const notes=related.length?'<details class="book-sky-card-hits"><summary>Card correspondences · '+new Set(related.map(hit=>hit.cardName)).size+'</summary><ul>'+related.map(hit=>'<li>'+e(hit.cardName)+' — '+e(hit.detail)+'</li>').join('')+'</ul></details>':'';
      return '<article class="book-sky-hit"><a class="book-sky-placement-row book-sky-chart-link" title="Open placement in Sky Chart" target="_blank" rel="noopener" href="'+e(url)+'">'+connector.placementTileMarkup(p,{includeSky:false,includeSign:false,includeHouse:false,referent:V.placementReferent(p.p||p.planet)})+'<span class="book-sky-chevron" aria-hidden="true"></span></a>'+notes+'</article>';
     }).join('')+'</div></section>';
    }).join('')+'</section>';
   }).join('');
   return '<section class="book-sky-group" data-sky-index="'+e(index)+'"><h4>'+e(group.name)+'</h4>'+houseMarkup+'</section>';
  }).join('')+'</div>';
 }
 (out.querySelector('.book-entry')||out).append(section);
 window.RelphiGlyphComponent?.hydrateInline(section);
}
window.RelphiGlyphComponent?.hydrateInline(out);
window.RelphiSkyConnector?.install();refreshSkyEvidence();window.addEventListener('relphi:sky-context-change',refreshSkyEvidence);

}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()})();
