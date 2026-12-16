// Shared deterministic semantic synthesis. No DOM, chart calculation, or network.
// Evidence is not a vote: multiple derivations from the same placement are
// corroborating descriptions of one observation, not independent observations.
(function(root){
  'use strict';
  const key=e=>e.kind+':'+String(e.id||e.value||'').toLowerCase();
  const unique=xs=>[...new Set(xs)].sort();
  const words=xs=>xs.length<2?xs[0]||'':xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
  const lower=s=>String(s||'').toLowerCase();
  const packFor=(source,e)=>source==='ruler'||source==='planet-relationship'?'planetary-majors':source==='polarity-derived-sign'||(source==='pattern'&&e?.raw?.type==='sign')?'zodiac-majors':source==='pattern'&&e?.raw?.type==='decan'?'decans':'full';
  function synthesize(analysis,{enabledKeys,reference,limit=16}={}){
    const evidence=(analysis?.evidence||[]).filter(e=>!enabledKeys||enabledKeys.has(key(e)));
    const enabled=new Map(evidence.map(e=>[key(e),e]));
    const all=analysis?.evidence||[];
    const observations=[],themes=[],candidates=[],covered=new Set(),domains=new Set();
    const subject=e=>e.subjectId||null;
    const skyLabel=e=>e.skySlot?'Sky '+e.skySlot:'the sky';
    const compare=(analysis?.perSky||[]).length>1;
    const context=e=>compare?' in '+skyLabel(e):'';
    const add=(id,text,score,source,items,opts={})=>{
      if(!text||!items.length)return;
      const evidenceKeys=unique(items.map(key)),subjects=unique(items.flatMap(e=>e.subjectIds||[subject(e)]).filter(Boolean));
      if(evidenceKeys.some(k=>!enabled.has(k)))return;
      const proposition={id,kind:opts.kind||'observation',subjects,evidenceKeys,
        concepts:unique(opts.concepts||[]),scope:opts.scope||null,
        statement:opts.statement||items[0].value,experimental:!!opts.experimental};
      const evidenceRecord={...items[0],evidenceKeys,subjectIds:subjects,synthesis:proposition};
      candidates.push({id,text,score,source,evidence:evidenceRecord,pack:opts.pack||packFor(source,items[0]),packReason:source,proposition});
      themes.push(proposition);
    };
    // Keep the input's direct observations available independently of the
    // interpretive layer. A missing placement cannot support a proposition.
    const placementBySubject=new Map(all.filter(e=>e.kind==='placement'&&subject(e)).map(e=>[subject(e),e]));
    for(const e of evidence.filter(e=>e.kind==='placement'))observations.push({id:key(e),subject:subject(e),statement:e.value,sky:e.skySlot||null});
    const relations=evidence.filter(e=>e.kind==='planet-relationship'&&e.condition&&subject(e)&&
      placementBySubject.has(subject(e))&&enabled.has(key(placementBySubject.get(subject(e))))&&reference?.planet?.(e.planet)?.principle);
    const groups=new Map();
    for(const e of relations){
      // A shared traditional host is a common jurisdiction, not an aspect.
      const id=JSON.stringify([e.skySlot||e.sky,e.condition.host]);
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(e);
    }
    for(const [id,items] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
      const members=[...new Map(items.map(e=>[subject(e),e])).values()].sort((a,b)=>subject(a).localeCompare(subject(b)));
      const concepts=unique(members.map(e=>reference.planet(e.planet).principle));
      if(concepts.length<2)continue;
      const host=members[0].condition.host,hostPrinciple=reference.planet(host)?.principle;
      if(!hostPrinciple)continue;
      const signs=unique(members.map(e=>e.sign)),sameSign=signs.length===1;
      const field=sameSign?signs[0]+' affairs':host+'-ruled affairs';
      const support=members.flatMap(e=>[e,placementBySubject.get(subject(e))]);
      const signPatterns=evidence.filter(e=>e.kind==='pattern'&&e.raw?.type==='sign'&&signs.includes(e.value)&&
        Array.isArray(e.subjectIds)&&e.subjectIds.length&&e.subjectIds.every(s=>members.some(m=>subject(m)===s)));
      support.push(...signPatterns);
      const functions=words(concepts.map(lower));
      const focus=lower(hostPrinciple);
      const text=concepts.includes(hostPrinciple)
        ?'How can '+functions+' be brought into coherence through '+field+context(members[0])+'?'
        :'How can '+functions+' contribute to '+focus+' through '+field+context(members[0])+'?';
      add('jurisdiction:'+id,text,120+Math.min(8,concepts.length),'synthesis',support,{
        kind:'shared-jurisdiction',concepts:[...concepts,hostPrinciple],scope:members[0].skySlot||null,
        statement:words(members.map(e=>e.planet))+' operate within '+field+context(members[0])+', bringing '+functions+' into the jurisdiction of '+host+'.',pack:'full'
      });
      members.forEach(e=>covered.add(subject(e)));domains.add(id);
    }
    // A planet not already participating in a higher-order proposition keeps
    // its own distinct role. Dignities and motion qualify it rather than
    // manufacturing extra questions from the same placement.
    for(const e of relations){
      if(covered.has(subject(e)))continue;
      const p=reference.planet(e.planet),c=e.condition;
      const q=e.retrograde&&p.retrograde
        ?'What needs to be reconsidered as '+e.planet+' works in '+c.host+"'s "+c.mode+' '+c.element+' affairs'+context(e)+'?'
        :reference.relationshipQuestion(e.planet,e.sign);
      const text=compare&&q&&!q.includes('Sky ')?q.replace(/\\?$/,context(e)+'?'):q;
      add('placement:'+subject(e),text,93+(c.statuses?.length||0)*2,'planet-relationship',[e,placementBySubject.get(subject(e))],{
        kind:'planet-in-jurisdiction',concepts:[p.principle],scope:e.skySlot||null,
        statement:e.value+' · '+p.principle+' in '+c.host+"'s "+c.mode+' '+c.element+' affairs'
      });
    }
    // Keep distinct patterns and symbolic lenses available. Suppress
    // descriptions of the exact same members already synthesized above.
    const composite=themes.filter(t=>t.kind==='shared-jurisdiction');
    const contained=ids=>ids?.length&&composite.some(t=>ids.every(id=>t.subjects.includes(id)));
    for(const e of evidence){
      if(e.kind==='pattern'){
        const p=e.raw||{};
        if(contained(e.subjectIds))continue;
        const ids=e.subjectIds||[];
        if(ids.some(id=>placementBySubject.has(id)&&!enabled.has(key(placementBySubject.get(id)))))continue;
        const questions={
          sign:'What does the concentration in '+p.value+' ask to be developed?',
          cluster:'What needs to be integrated among '+p.value+'?',
          mode:'Where is the '+lower(p.value)+' emphasis asking for a different response?',
          element:'How might the concentration of '+lower(p.value)+' be put to use?',
          decan:'What remains to be understood about the repeating '+p.value+' emphasis?'
        };
        // No inferred apex, bridge, or cross-sky contact from a display name.
        const q=p.type==='configuration'?'What remains to be understood about the reported '+p.value+' configuration?':questions[p.type];
        add('pattern:'+key(e),q,86+(p.score||0),p.type==='configuration'?'configuration':p.type==='cluster'?'cluster':'pattern',[e],{kind:p.type==='configuration'?'reported-configuration':'concentration'});
      }else if(e.kind==='hit'){
        if(contained(e.subjectIds))continue;
        add('lens:'+key(e),'What further insight does '+e.value+' offer into this sky?',70+Math.min(12,e.count||0),'card-hit',[e],{kind:'symbolic-lens'});
      }else if(e.kind==='ruler'){
        // A repeated ruler is a lens derived from Card Hits, not another
        // independent confirmation of a traditional jurisdiction.
        if([...domains].some(id=>JSON.parse(id)[1]===e.value))continue;
        add('ruler:'+key(e),reference?.planetQuestion?.(e.value,'repeated'),76+Math.min(6,e.count||0),'ruler',[e],{kind:'symbolic-lens',concepts:[reference?.planet?.(e.value)?.principle].filter(Boolean)});
      }else if(e.kind==='tag'){
        if(composite.some(t=>t.concepts.some(c=>lower(c)===lower(e.value))))continue;
        add('tag:'+key(e),'What remains unresolved about '+lower(e.value)+' in this reading?',65+Math.min(5,e.count||0),'tag',[e],{kind:'symbolic-lens',concepts:[e.value]});
      }else if(e.kind==='polarity'&&analysis.polarityDiagnostic){
        const p=analysis.polarityDiagnostic;
        add('experimental:'+key(e),'What does the experimental polarity-derived '+p.sign+' association invite us to explore?',1,'polarity-derived-sign',[e],{kind:'experimental-lens',experimental:true,pack:'zodiac-majors'});
      }
    }
    candidates.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    // Retain different owners even if the wording is similar. Prefer an
    // independent subject over a second lens on a subject already selected.
    const chosen=[],seen=new Set();
    for(const q of candidates){
      const id=JSON.stringify([q.text,q.proposition.subjects,q.proposition.scope]);
      if(seen.has(id))continue;seen.add(id);chosen.push(q);
    }
    return {version:1,observations,propositions:chosen.map(q=>q.proposition),questions:chosen.slice(0,limit)};
  }
  root.RelphiSynthesis=Object.freeze({version:1,synthesize,evidenceKey:key});
})(typeof window==='object'?window:globalThis);
