// Shared catalog over canonical sources. No independent interpretations.
(function(){'use strict';
const R=window.RELPHI_SYMBOLIC_REFERENCE,V=window.RelphiPlacementVocab,G=window.RelphiGlyphRegistry,T=window.RelphiTarotSearch;
const cards=window.RELPHI_TAROT_CARDS||[], nodes=new Map(), edges=[];
const groups=Object.freeze({tarot:'Tarot',planet:'Planets',sign:'Signs',element:'Elements',modality:'Modalities',house:'Houses',aspect:'Aspect types',hebrew:'Hebrew letters',decan:'Decans'});
const norm=T.normalize,slug=s=>norm(s).replace(/[\s_]+/g,'-'),cap=s=>String(s).replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function add(group,key,name,summary='',glyph='',aliases=[],data=null){const id=group+':'+key;nodes.set(id,{id,group,key,name,summary,glyph,aliases,data});return id}
function edge(a,b,type,source){if(a!==b&&nodes.has(a)&&nodes.has(b)&&!edges.some(e=>e.a===a&&e.b===b&&e.type===type))edges.push({a,b,type,source})}
const affairs=R.signAffairs,signs=Object.keys(affairs),planet=n=>'planet:'+slug(n),sign=n=>'sign:'+slug(n);
for(const [n,p] of Object.entries(R.planets))add('planet',slug(n),n,[p.principle,p.direct].filter(Boolean).join(' · '),slug(n),[...(p.operations||[]),V.placement[slug(n)]],p);
for(const [n,p] of Object.entries(affairs))add('sign',slug(n),n,V.sign[n]||'',slug(n),[],p);
for(const n of new Set(Object.values(affairs).map(p=>p.element)))add('element',slug(n),n,V.element[n]||'',slug(n));
for(const n of new Set(Object.values(affairs).map(p=>p.mode)))add('modality',slug(n),n,'Zodiacal modality');
for(let n=1;n<=12;n++)add('house',String(n),'House '+n,V.house[n]||'','',['H'+n]);
for(const a of window.RelphiHarmonicOrb.aspects)add('aspect',a.id,cap(a.id),[V.aspect[a.id],a.angle+'° · harmonic '+a.harmonic].filter(Boolean).join(' · '),a.id,[],a);
for(const g of G.entries.filter(e=>e.id.startsWith('hebrew-')))add('hebrew',g.id.slice(7),g.name,'Hebrew letter',g.id,g.aliases,g);
for(const c of cards.slice().sort(T.compareDisplayOrder))add('tarot',c.card_id,T.title(c),T.interpretation(c),'',[c.name,c.systems?.thoth?.display_name,c.systems?.golden_dawn_rws?.display_name],c);
for(const [n,p] of Object.entries(affairs)){
 const s=sign(n);edge(s,planet(p.host),'Domicile ruler','Traditional rulership');edge(s,'element:'+slug(p.element),'Element','Sign affairs');edge(s,'modality:'+slug(p.mode),'Modality','Sign affairs');
 for(const name of Object.keys(R.planets))for(const status of R.traditionalCondition(name,n)?.statuses||[])if(status!=='domicile')edge(s,planet(name),cap(status),'Traditional dignity');
}
const values=v=>String(v||'').split(/\s*[,;/]\s*/).filter(Boolean);
for(const c of cards){const id='tarot:'+c.card_id,a=c.astrology||{},h=c.hebrew||{};
 for(const n of values(a.planet))edge(id,planet(n),'Planetary attribution','Tarot canon');
 for(const n of values(a.sign))edge(id,sign(n),'Zodiacal attribution','Tarot canon');
 // The suit element, zodiacal element of a major, or explicit element
 // attribution is authoritative; court zodiac ranges are not suit elements.
 const element=c.element||a.element||(/element/i.test(a.attribution_type||'')?a.zodiac_range:'');
 for(const n of values(element))edge(id,'element:'+slug(n),'Element','Tarot canon');
 const letter=G.resolve(h.letter_name||h.letter||'');if(letter?.id.startsWith('hebrew-'))edge(id,'hebrew:'+letter.id.slice(7),'Hebrew attribution','Tarot canon');
 if(c.card_type==='Pip'){const z=signs.find(n=>norm(n)===norm(a.sign)),degree=String(a.degree_span||a.decan||'').match(/\d+/),i=degree?Math.floor(Number(degree[0])/10):['first','second','third'].findIndex(n=>norm(a.decan).includes(n));
 if(z&&i>=0&&i<3){const key=slug(z)+'-'+(i+1),d='decan:'+key;if(!nodes.has(d))add('decan',key,z+' · '+i*10+'°–'+(i+1)*10+'°',a.decan||'Decan','',[z+' decan '+(i+1)],{sign:z,index:i});
 edge(d,sign(z),'Sign','Zodiacal division');edge(d,planet(a.decan_ruler||a.planet),'Face ruler','Traditional rulership');edge(id,d,'Decan attribution','Tarot canon')}}
}
function direct(id){return edges.filter(e=>e.a===id||e.b===id).map(e=>({...e,id:e.a===id?e.b:e.a,derived:false}))}
function related(id){id=catalogId(id);const own=nodes.get(id);if(!own)return [];const out=direct(id),seen=new Set(out.map(e=>e.id));
 function follow(from,types,depth,path){if(!depth)return;for(const e of direct(from)){const target=nodes.get(e.id);if(e.id===id||path.includes(e.id)||!types.includes(target.group))continue;if(!seen.has(e.id)){seen.add(e.id);out.push({...e,derived:true,via:path.slice(1).map(k=>nodes.get(k).name)})}if(['sign','tarot','decan'].includes(target.group))follow(e.id,types,depth-1,[...path,e.id])}}
 if(['modality','element'].includes(own.group))for(const s of direct(id).filter(e=>nodes.get(e.id).group==='sign'))follow(s.id,own.group==='element'?['decan','hebrew']:['tarot','decan','hebrew'],2,[id,s.id]);
 if(['planet','sign','hebrew','decan','tarot','element'].includes(own.group))for(const t of direct(id).filter(e=>nodes.get(e.id).group==='tarot'))follow(t.id,['hebrew'],1,[id,t.id]);
 return out}
function list(group){const a=[...nodes.values()].filter(n=>!group||n.group===group);if(group==='decan')a.sort((a,b)=>signs.indexOf(a.data.sign)-signs.indexOf(b.data.sign)||a.data.index-b.data.index);return a}
function search(q){const query=norm(q),terms=query.split(/\s+/).filter(Boolean);if(!terms.length)return[];const score=new Map();
 for(const n of nodes.values()){if(n.group==='tarot')continue;const g=G.get(n.glyph),aliases=[...n.aliases,...(g?.aliases||[]),g?.fallback].filter(Boolean).map(norm),exact=norm(n.name)===query||aliases.includes(query),hay=norm([n.name,n.summary,groups[n.group],...aliases].join(' '));if(exact||terms.every(t=>hay.includes(t)))score.set(n.id,exact?100:20);if(exact)for(const r of related(n.id))score.set(r.id,Math.max(score.get(r.id)||0,r.derived?3:8))}
 T.search(q).forEach((c,i)=>score.set('tarot:'+c.card_id,Math.max(score.get('tarot:'+c.card_id)||0,70-i/100)));
 return [...score].sort((a,b)=>b[1]-a[1]).map(([id])=>nodes.get(id)).filter(Boolean)}
function bookHref(params={}){const p=new URLSearchParams(params),r=new URLSearchParams(location.search).get('ref');if(/\/tarot\.html$/.test(location.pathname)){if(r)p.set('ref',r);return location.origin+location.pathname+(p.size?'?'+p:'')}return 'tarot.html'+(p.size?'?'+p:'')}
function catalogId(id){return typeof id==='string'&&id.startsWith('tarot:')?'tarot:'+window.RelphiTarotIdentity.canonicalId(id.slice(6)):id}
function href(id){id=catalogId(id);const n=nodes.get(id);return bookHref(n?.group==='tarot'?{card:n.key}:{entry:id})}
function grouped(items){return Object.keys(groups).map(group=>({group,label:groups[group],items:items.filter(n=>n.group===group)})).filter(g=>g.items.length)}
function symbolGlyph(n,size=24){
 if(!n)return '';
 if(n.group==='house')return window.RelphiHouseMedallion?.create(Number(n.key))?.outerHTML||'';
 const key=n.group==='decan'?slug(n.data.sign):n.glyph||n.key;
 return window.RelphiGlyphComponent?.inlineMarkup(key,size)||'';
}
function tarotThumb(n,width=60,height=103){
 if(n?.group!=='tarot')return '';
 return '<img class="book-tarot-thumb" src="assets/tarot/rws/'+esc(n.key)+'.webp" alt="" width="'+width+'" height="'+height+'" loading="lazy" decoding="async">';
}
function relatedMarkup(id,{excludeGroups=[]}={}){
 const rel=related(id).filter(edge=>!excludeGroups.includes(nodes.get(edge.id)?.group));if(!rel.length)return '';
 return '<section class="book-correspondences"><h3>Correspondences</h3>'+grouped([...new Map(rel.map(r=>[r.id,nodes.get(r.id)])).values()]).map(g=>{
  const isTarot=g.items[0]?.group==='tarot';
  return '<h4>'+esc(g.label)+'</h4><ul'+(isTarot?' class="book-correspondence-cards"':'')+'>'+(isTarot?g.items.slice().sort((a,b)=>T.compareDisplayOrder(a.data,b.data)):g.items).map(n=>{
   if(isTarot)return '<li><a href="'+esc(href(n.id))+'" aria-label="'+esc(n.name)+'">'+tarotThumb(n)+'</a></li>';
   const matches=rel.filter(r=>r.id===n.id);
   return '<li><a href="'+esc(href(n.id))+'">'+symbolGlyph(n,22)+esc(n.name)+'</a><small>'+esc(matches.map(r=>r.derived?'Via '+r.via.join(' → '):r.type+' · '+r.source).join('; '))+'</small></li>';
  }).join('')+'</ul>';
 }).join('')+'</section>';
}
function isTarotRoute(){const p=new URLSearchParams(location.search);if(p.has('command')||p.has('card')||p.has('filter')||p.has('date')||/^#date[=:]/i.test(location.hash))return true;if(p.has('entry')||p.has('q'))return false;if(p.has('collection'))return false;return /^#tarot-(?:all|search|date|spread|chart|connectedDecans|spell)/i.test(location.hash)}
window.RelphiSymbolCatalog=Object.freeze({isTarotRoute,groups,list,get:id=>nodes.get(catalogId(id)),related,search,href,bookHref,grouped,relatedMarkup,symbolGlyph,tarotThumb,escape:esc});
})();
