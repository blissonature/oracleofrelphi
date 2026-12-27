(function(){'use strict';function init(){
const C=window.RelphiSymbolCatalog,root=document.getElementById('bookCatalog'),workspace=document.getElementById('bookTarotWorkspace');if(!root||!C)return;
const e=C.escape,p=new URLSearchParams(location.search),id=p.get('entry'),q=p.get('q'),collection=p.get('collection'),n=C.get(id),legacy=p.has('card')||p.has('filter')||p.has('date')||/^#date[=:]/i.test(location.hash),showTarot=C.isTarotRoute();
function link(label,params){const active=params.collection==='tarot'?showTarot:params.collection?collection===params.collection:!collection&&!id&&!q&&!showTarot;return '<a class="relphi-tab'+(active?' is-active':'')+'" '+(active?'aria-current="page" ':'')+'href="'+e(C.bookHref(params))+'">'+e(label)+'</a>'}
function glyph(n){const g=window.RelphiGlyphRegistry.get(n.glyph);return g?.asset?'<img src="'+e(g.asset)+'" alt="" width="28" height="28">':g?.fallback?'<span aria-hidden="true">'+e(g.fallback)+'</span>':''}
function items(list){return '<ul class="book-symbol-list">'+list.map(n=>'<li><a href="'+e(C.href(n.id))+'">'+glyph(n)+e(n.name)+'</a>'+(n.group!=='tarot'&&n.summary?'<small>'+e(n.summary)+'</small>':'')+'</li>').join('')+'</ul>'}
// Full entries reuse the shared reference sources rather than a parallel symbol database.
const R=window.RELPHI_SYMBOLIC_REFERENCE,L=window.RELPHI_LOCKED_INTERPRETATIONS?.ingredient_definitions||{},V=window.RelphiPlacementVocab;
const cap=value=>String(value||'').replace(/^./,c=>c.toUpperCase());
const sentence=value=>{const t=cap(value);return t&&/[.!?]$/.test(t)?t:t+'.'};
const symbolLink=node=>'<a href="'+e(C.href(node.id))+'">'+e(node.name)+'</a>';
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
function symbolReference(n){
 if(n.group==='planet')return planetaryReference(n);
 const numbers=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
 const ref=n.group==='element'?{air:'air_swords',fire:'fire_wands',water:'water_cups',earth:'earth_pentacles_disks'}[n.key]:n.group==='house'?'house_'+numbers[Number(n.key)]:n.group==='aspect'?'aspect_'+n.key.replace(/-/g,''):n.key;
 const item=['sign','element','house','aspect','hebrew'].includes(n.group)?L[ref]:null;
 return '<p>'+e(n.summary)+'</p>'+(item?referenceSection('Meaning and use',rows([['Operation',item.operation],['Interpretive question',cap(item.question)],['Contribution',sentence(item.contribution)]])):'');
}
root.querySelector('#bookCollections').innerHTML=link('All collections',{})+Object.entries(C.groups).map(([k,v])=>link(v,{collection:k})).join('');
const searchForm=root.querySelector('#bookSearch'),searchInput=root.querySelector('#oracleCommand'),clearButton=searchForm.querySelector('[data-clear-search-terms]');
root.querySelector('#bookSearchLabel').textContent=showTarot?'Search Tarot':'Search the Book of Symbols';
searchInput.placeholder=showTarot?'Cards, planets, signs, ranks, themes, or commands':'Search all collections';
if(!showTarot){
 searchInput.value=q||'';
 const updateClear=()=>{clearButton.disabled=!searchInput.value.trim()&&!q};
 updateClear();
 searchInput.addEventListener('input',updateClear);
 searchForm.addEventListener('submit',event=>{event.preventDefault();const val=searchInput.value.trim();location.href=C.bookHref(val?{q:val}:{})});
 clearButton.addEventListener('click',()=>{if(q){location.href=C.bookHref({});return}searchInput.value='';updateClear();searchInput.focus()});
}
const out=root.querySelector('#bookContent');workspace.hidden=!showTarot;
if(showTarot){out.innerHTML='<h2>Tarot</h2>';if(!legacy)document.getElementById('showAllCards')?.click()}
else if(n){const list=C.list(n.group),i=list.findIndex(x=>x.id===id);out.innerHTML='<article class="relphi-panel book-entry"><p>'+link(C.groups[n.group],{collection:n.group})+'</p><h2>'+glyph(n)+e(n.name)+'</h2>'+symbolReference(n)+C.relatedMarkup(id,{excludeGroups:n.group==='planet'?['sign']:[]})+(n.group==='planet'?'<p><a href="planetaryhours.html?body='+encodeURIComponent(n.name)+'">Where’s the Wanderer · '+e(n.name)+'</a></p>':'')+'<nav class="book-collections" aria-label="Adjacent symbols">'+(i>0?'<a href="'+e(C.href(list[i-1].id))+'">← '+e(list[i-1].name)+'</a>':'')+(i+1<list.length?'<a href="'+e(C.href(list[i+1].id))+'">'+e(list[i+1].name)+' →</a>':'')+'</nav></article>'}
else if(q){const found=C.search(q);out.innerHTML='<h2>Results for '+e(q)+'</h2>'+(found.length?C.grouped(found).map(g=>'<section><h3>'+e(g.label)+'</h3>'+items(g.items)+'</section>').join(''):'<p>No matching canonical symbols.</p>')}
else if(C.groups[collection])out.innerHTML='<h2>'+e(C.groups[collection])+'</h2>'+items(C.list(collection));
else out.innerHTML='<h2>Collections</h2><div class="book-index">'+Object.entries(C.groups).map(([k,v])=>'<a class="relphi-card" href="'+e(C.bookHref({collection:k}))+'"><strong>'+e(v)+'</strong><small>'+C.list(k).length+' entries</small></a>').join('')+'</div>';
function showEvidence(){const previous=out.querySelector('.book-sky-evidence');previous?.remove();if(!id&&!q)return;const hits=window.RelphiSkyConnector?.evidence(q,id)||[];if(!hits.length)return;const section=document.createElement('section');section.className='book-sky-evidence';section.innerHTML='<h3>Sky Connector matches</h3><ul>'+hits.slice(0,40).map(h=>'<li><strong>'+e(h.name)+'</strong><small>'+e(h.detail)+'</small></li>').join('')+'</ul>';out.append(section)}
window.RelphiSkyConnector?.install();showEvidence();window.addEventListener('relphi:sky-context-change',showEvidence);

}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()})();
