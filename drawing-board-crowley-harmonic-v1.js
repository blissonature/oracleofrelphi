// Crowley harmonic divination helper for the Drawing Board.
(function(){
  'use strict';
  if(!document.body?.classList.contains('relphi-dedicated-board')) return;
  if(window.__relphiCrowleyHarmonicV1) return;
  window.__relphiCrowleyHarmonicV1=true;

  const TEMPLATE_ID='crowley-harmonic-divination-12';
  const SIGNIFICATOR_KEY='relphiOpeningKeySignificatorV1';
  const ASPECTS={
    0:{name:'Conjunction',angle:0,harmonic:1},
    1:{name:'Adjacent / semisextile',angle:30,harmonic:12},
    2:{name:'Sextile',angle:60,harmonic:6},
    3:{name:'Square',angle:90,harmonic:4},
    4:{name:'Trine',angle:120,harmonic:3},
    5:{name:'Quincunx',angle:150,harmonic:12},
    6:{name:'Opposition',angle:180,harmonic:2}
  };
  const OPERATIONS=[
    {n:1,name:'The Situation',field:'IHVH · four piles',note:'Nested cuts form Yod · Heh · Vav · Final Heh from right to left. The Significator pile tests the question domain.'},
    {n:2,name:'Development',field:'12 astrological houses',note:'Deal cyclically into twelve houses. Commit to the expected house before locating the Significator; a cognate house gets one second test.'},
    {n:3,name:'Further Development',field:'12 zodiac signs',note:'Deal cyclically into twelve signs. Commit to the expected sign before locating the Significator; a cognate sign gets one second test.'},
    {n:4,name:'Penultimate Aspects',field:'Significator + 36-card ring',note:'Place the Significator centrally and arrange the following 36 cards around it. Decan correspondences remain attached to the small cards.'},
    {n:5,name:'Final Result',field:'10 Tree of Life piles',note:'Deal cyclically into ten Sephiroth. Commit to the expected Sephira before locating the Significator; a mismatch does not necessarily invalidate this operation.'}
  ];
  const DOMAINS=[
    {id:'Yod',letter:'Yod',element:'Fire',suit:'Wands',core:'Work · business · enterprise',explain:'What you are doing, initiating, building, pursuing, or investing energy into.',terms:['work','job','career','business','enterprise','project','goal','action','activity','ambition','initiative','leadership','creative work','creation','build','launch','purpose','vocation','effort','energy','drive','will','competition','performance','profession','employment','coworker','boss','client','company','startup','study project']},
    {id:'Heh',letter:'Heh',element:'Water',suit:'Cups',core:'Love · marriage · pleasure',explain:'What is felt, desired, enjoyed, bonded with, or emotionally related to.',terms:['love','marriage','romance','relationship','partner','dating','friendship','friend','family feeling','affection','emotion','feelings','pleasure','enjoyment','desire','intimacy','connection','bond','reconciliation','heart','social','companionship','attraction','crush','sex','sexuality','celebration','happiness','grief']},
    {id:'Vav',letter:'Vav',element:'Air',suit:'Swords',core:'Trouble · loss · scandal · quarrelling',explain:'What is contested, threatened, disputed, severed, judged, communicated, or mentally fought through.',terms:['trouble','loss','scandal','quarrel','quarrelling','conflict','fight','argument','dispute','legal','lawsuit','court','accusation','gossip','rumor','communication problem','misunderstanding','decision','judgment','strategy','opposition','enemy','breakup','separation','betrayal','crisis','danger','problem','stress','anxiety','competition conflict','complaint','discipline','termination']},
    {id:'Heh-final',letter:'Final Heh',element:'Earth',suit:'Pentacles',core:'Money · goods · material matters',explain:'What is owned, paid for, embodied, housed, maintained, exchanged, or made materially real.',terms:['money','cash','income','pay','salary','benefits','debt','loan','bill','rent','mortgage','house','home','property','real estate','goods','purchase','shopping','price','cost','budget','savings','bank','finance','financial','material','possession','object','car','vehicle','food','body','health cost','resource','equipment','contract value','asset','inheritance','payment','sale','buy','sell']}
  ];

  const HOUSES=[
    ['1st','Self · body · appearance · beginnings'],['2nd','Money · possessions · values'],['3rd','Communication · siblings · short travel'],
    ['4th','Home · family · roots'],['5th','Creativity · children · pleasure · romance'],['6th','Work · health · service · daily routine'],
    ['7th','Partnerships · marriage · open enemies'],['8th','Death · transformation · other people’s money · sex'],['9th','Philosophy · long travel · higher education · religion'],
    ['10th','Career · reputation · public life'],['11th','Friends · hopes · groups · social concerns'],['12th','Hidden matters · isolation · the unconscious']
  ];
  const SIGNS=[
    ['Aries','Initiative · beginnings · self · conflict'],['Taurus','Stability · material matters · beauty · possessions'],
    ['Gemini','Communication · duality · intellect · siblings'],['Cancer','Home · emotion · past'],['Leo','Creativity · will · leadership · children'],
    ['Virgo','Analysis · service · health · craftsmanship'],['Libra','Balance · relationships · justice · aesthetics'],
    ['Scorpio','Transformation · death · sex · occult · power'],['Sagittarius','Philosophy · travel · expansion · religion · law'],
    ['Capricorn','Ambition · career · authority · material goals'],['Aquarius','Groups · ideals · rebellion · future'],['Pisces','Spirituality · illusion · sacrifice · unconscious']
  ];
  const SEPHIROTH=[
    ['Kether','Crown · highest cause'],['Chokmah','Wisdom · initial impulse'],['Binah','Understanding · form · limitation'],
    ['Chesed','Mercy · expansion · help'],['Geburah','Severity · conflict · what must be cut away'],['Tiphareth','Beauty · harmony · central issue'],
    ['Netzach','Victory · feeling · desire'],['Hod','Splendour · intellect · communication'],['Yesod','Foundation · hidden forces'],['Malkuth','Kingdom · material outcome']
  ];

  let operation=1, anchor=0, significatorAnchor=0, countDirection=1, countValue=3, pairRadius=1, expectedDomain='', domainLocked=false, revealedDomain='', significatorId='', operationDeck=null, attemptFailed=false;
  let activePacket=[], operationDeckState=null, operationStackResult=null, expectedStackIndex=-1, secondStackIndex=-1;
  let phase='domain', stageStep='choose', fieldLabel='', fieldIndex=-1, terminalMessage='', cutPosition=39, storySteps=[], pairSteps=[], completedOperations=[];
  let storyNotes={},pairNotes={},mainLines='',reviewStage='',storyCursor=-1;
  const ledgerBridge=()=>window.RelphiTarotLedgerBridge;
  const escapeText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function sessionSnapshot(){
    return {version:2,operation,anchor,significatorAnchor,countDirection,countValue,pairRadius,expectedDomain,domainLocked,revealedDomain,significatorId,operationDeck,attemptFailed,activePacket,operationDeckState,operationStackResult,expectedStackIndex,secondStackIndex,phase,stageStep,fieldLabel,fieldIndex,terminalMessage,cutPosition,storySteps,pairSteps,completedOperations,storyNotes,pairNotes,mainLines,reviewStage,storyCursor};
  }
  function persist(){ledgerBridge()?.saveOpeningKeySession?.(sessionSnapshot());}
  function restoreMethodSession(){
    const saved=ledgerBridge()?.openingKeySession?.();
    if(saved?.version!==2)return false;
    ({operation,anchor,significatorAnchor,countDirection,countValue,pairRadius,expectedDomain,domainLocked,revealedDomain,significatorId,operationDeck,attemptFailed,activePacket,operationDeckState,operationStackResult,expectedStackIndex,secondStackIndex,phase,stageStep,fieldLabel,fieldIndex,terminalMessage,cutPosition,storySteps,pairSteps,completedOperations}=saved);
    storyNotes=saved.storyNotes||{};pairNotes=saved.pairNotes||{};mainLines=String(saved.mainLines||'');reviewStage=saved.reviewStage||'';storyCursor=Number.isInteger(saved.storyCursor)?saved.storyCursor:-1;
    return true;
  }
  function wrapIndex(value,length){return ((value%length)+length)%length;}
  function targetIndex(){
    const length=activePacket.length,movement=countHarmonic(countValue).movement*countDirection;
    if(!length)return -1;
    if(operation===4&&length===37){
      if(anchor===0)return movement===0?0:(movement>0?1+wrapIndex(movement-1,36):1+wrapIndex(movement,36));
      return 1+wrapIndex(anchor-1+movement,36);
    }
    return wrapIndex(anchor+movement,length);
  }
  function pairIndices(radius=pairRadius){
    const length=activePacket.length;
    if(length<3||radius<1)return [];
    if(operation===4&&length===37)return [radius,37-radius];
    const left=wrapIndex(significatorAnchor-radius,length),right=wrapIndex(significatorAnchor+radius,length);
    return left===right||left===significatorAnchor||right===significatorAnchor?[]:[left,right];
  }
  function cardTitle(id){return ledgerBridge()?.titleFor?.(id)||id||'—';}
  function cardReferent(index,role=''){return cardReferenceArt(activePacket[index],role);}
  function cardReferenceArt(id,role=''){
    const ref=ledgerBridge()?.openingKeyCardReference?.(id);
    if(!ref)return '<span>—</span>';
    const decan=ref.decan?[ref.decanRuler,ref.sign,ref.range].filter(Boolean).join(' · '):'';
    return '<figure class="crowley-focus-card" data-opening-card-id="'+escapeText(id)+'">'+(role?'<span class="crowley-card-role">'+escapeText(role)+'</span>':'')+'<img src="'+escapeText(ref.image)+'" alt="'+escapeText(ref.title)+'" width="500" height="866" loading="lazy"><figcaption><b>'+escapeText(ref.title)+'</b>'+'<details><summary>Referents</summary>'+(ref.referent&&ref.referent!==ref.title?'<small>'+escapeText(ref.referent)+'</small>':'')+(ref.themes.length?'<small>'+escapeText(ref.themes.join(' · '))+'</small>':'')+(decan?'<small>'+escapeText(decan)+'</small>':'')+'</details></figcaption></figure>';
  }

  function storedSignificator(){
    try{return String(localStorage.getItem(SIGNIFICATOR_KEY)||'');}catch(_){return '';}
  }
  function rememberSignificator(id){
    significatorId=String(id||'');
    try{
      if(significatorId)localStorage.setItem(SIGNIFICATOR_KEY,significatorId);
      else localStorage.removeItem(SIGNIFICATOR_KEY);
    }catch(_){}
    return significatorId;
  }
  function significatorTitle(){
    return window.RelphiTarotLedgerBridge?.titleFor?.(significatorId)||'Selected card';
  }
  function resetAttemptControls(box){
    expectedDomain='';domainLocked=false;revealedDomain='';operationDeck=null;attemptFailed=false;phase='domain';cutPosition=39;terminalMessage='';
    if(!box)return;
    const expected=box.querySelector('#crowleyExpectedDomain');if(expected)expected.value='';
    const search=box.querySelector('#crowleyDomainSearch');if(search){search.value='';search.disabled=false;}
    box.querySelectorAll('[data-crowley-domain]').forEach(node=>node.disabled=false);
    box.querySelector('#crowleyDomainResults')?.classList.remove('is-locked');
    const lock=box.querySelector('#crowleyLockDomain');if(lock)lock.disabled=false;
    const reveal=box.querySelector('#crowleyDomainReveal');if(reveal)reveal.hidden=true;
    const invocation=box.querySelector('#crowleyInvocationStep');if(invocation)invocation.hidden=false;
    const invoke=box.querySelector('#crowleyInvoke');if(invoke)invoke.disabled=false;
    const cut=box.querySelector('#crowleyCutStep');if(cut)cut.hidden=true;
    const failure=box.querySelector('#crowleyFailureStep');if(failure)failure.hidden=true;

    syncCutControls(box);
    const makeCut=box.querySelector('#crowleyMakeCut');if(makeCut)makeCut.disabled=false;
    const actual=box.querySelector('#crowleyActualDomain');if(actual)actual.textContent='Awaiting cuts';
    renderDomainFilter(box);
  }
  function renderSignificatorState(box){
    if(!box)return;
    const has=!!significatorId;
    const choose=box.querySelector('#crowleySignificatorStep');
    const domain=box.querySelector('#crowleyDomainStep');
    const status=box.querySelector('#crowleySignificatorStatus');
    const memory=box.querySelector('#crowleyPersistentSignificator');
    if(choose)choose.hidden=has;
    if(domain)domain.hidden=!has;
    if(status)status.textContent=has?'Significator selected: '+significatorTitle()+' · kept hidden in the deck.':'No Significator selected.';
    if(memory)memory.textContent=has?'Significator: '+significatorTitle():'No Significator selected.';
    const change=box.querySelector('#crowleyChangeSignificator');if(change){change.disabled=domainLocked||phase!=='domain';change.hidden=domainLocked;}
    const picker=box.querySelector('#crowleyDomainPicker');if(picker)picker.hidden=domainLocked;
    const commit=box.querySelector('#crowleyDomainCommitRow');if(commit)commit.hidden=domainLocked;
    domain?.classList.toggle('is-committed',domainLocked);
  }

  function root(){return document.getElementById('shortListPanel');}
  function active(){
    return window.RelphiDrawingBoardOptionsBridge?.capture?.()?.rowActiveLayout?.id===TEMPLATE_ID;
  }
  function items(){return Array.from(root()?.querySelectorAll('.card-row-board .card-row-item')||[]);}
  function circularDistance(a,b){const d=Math.abs(a-b)%12;return Math.min(d,12-d);}
  function aspectForStep(step){
    const normalized=((Number(step)||0)%12+12)%12;
    return ASPECTS[Math.min(normalized,12-normalized)]||ASPECTS[0];
  }
  function countHarmonic(count){
    // The landing algorithm and the harmonic discovery are deliberately separate:
    // inclusive counting moves count-1 cards, while the count VALUE occupies that
    // many 30° units on the twelve-fold harmonic reference.
    const value=Math.max(1,Number(count)||1);
    const step=value%12;
    return {value,movement:value-1,step,aspect:aspectForStep(step)};
  }
  function pairHarmonic(radius){
    const r=Math.max(1,Number(radius)||1);
    // Pair Focus is a three-body relationship: both cards are equally distant
    // from the Significator, while their mutual separation is twice that distance.
    const reference=aspectForStep(r);
    const separation=(2*r)%12;
    return {radius:r,reference,separation,between:aspectForStep(separation)};
  }
  function interpretiveRelation(aspect,kind){
    const relation={
      0:'acts as one field: meanings fuse, intensify, or become difficult to separate',
      30:'sits beside the other with little shared structure: read the adjustment, translation, or blind spot between them',
      60:'opens a usable channel: the cards can cooperate when the opportunity is taken up',
      90:'creates active friction: each card presses the other into action, conflict, correction, or decision',
      120:'moves through an easy common pattern: the cards reinforce and carry one another with relatively little resistance',
      150:'requires continual recalibration: the cards are connected but do not naturally share a common frame',
      180:'forms a polarity: read the cards as opposing, mirroring, or completing ends of one axis'
    }[aspect.angle] || 'forms a harmonic relationship that modifies how the two meanings combine';
    return (kind==='pair'?'Paired cards':'Counted relationship')+' · '+aspect.name+' ('+aspect.angle+'°, H'+aspect.harmonic+'): '+relation+'.';
  }
  function interpretationContext(){
    const count=countHarmonic(countValue), pair=pairHarmonic(pairRadius), op=OPERATIONS[operation-1];
    return {
      operation:{...op},
      count:{...count,aspect:{...count.aspect},interpretation:interpretiveRelation(count.aspect,'count')},
      pair:{...pair,reference:{...pair.reference},between:{...pair.between},referenceInterpretation:interpretiveRelation(pair.reference,'count'),betweenInterpretation:interpretiveRelation(pair.between,'pair'),midpoint:'The Significator is the structural midpoint of this equidistant pair.'}
    };
  }
  function aspectId(aspect){return aspect.angle===30?'semi-sextile':aspect.name.toLowerCase();}
  function aspectColor(aspect){return window.RelphiSkyWheelSpec?.ASPECT_COLORS?.[aspectId(aspect)]||'currentColor';}
  function aspectDisclosure(aspect,kind,caption=''){
    return '<details class="crowley-aspect-disclosure" style="--crowley-aspect:'+escapeText(aspectColor(aspect))+'"><summary><svg data-crowley-aspect-glyph="'+escapeText(aspectId(aspect))+'" viewBox="-18 -18 36 36" aria-hidden="true"></svg><span><b>'+escapeText(aspect.angle===30?'Semisextile':aspect.name)+'</b><small>'+escapeText(caption||aspect.angle+'° · H'+aspect.harmonic)+'</small></span></summary><p>'+escapeText(interpretiveRelation(aspect,kind))+'</p></details>';
  }
  function pairVisual(leftId,rightId,radius){
    const pair=pairHarmonic(radius);
    return '<div class="crowley-pair-layout">'+cardReferenceArt(leftId,'−'+radius)+cardReferenceArt(significatorId,'Significator')+cardReferenceArt(rightId,'+'+radius)+'</div><svg class="crowley-pair-lines" viewBox="0 0 300 28" aria-hidden="true"><path d="M50 0 V8 H150 V0 M150 8 H250 V0" fill="none" stroke="'+escapeText(aspectColor(pair.reference))+'" stroke-width="2"/><path d="M50 12 V24 H250 V12" fill="none" stroke="'+escapeText(aspectColor(pair.between))+'" stroke-width="2"/></svg><div class="crowley-pair-relations">'+aspectDisclosure(pair.reference,'count','Each card ↔ Significator')+aspectDisclosure(pair.between,'pair','Paired cards ↔ each other')+'</div>';
  }
  function noteField(kind,key,value,prompt){
    return '<label class="crowley-narrative-note">'+escapeText(prompt)+'<textarea rows="2" data-crowley-note="'+kind+'" data-note-key="'+escapeText(key)+'" placeholder="Your observation (optional)">'+escapeText(value||'')+'</textarea></label>';
  }
  function storySequenceMarkup(steps){
    if(!steps.length)return '<p>No counting steps yet.</p>';
    const seen=new Set([steps[0].from]);
    let html=cardReferenceArt(steps[0].from,'Beginning');
    steps.forEach((step,i)=>{
      const closes=seen.has(step.to);
      html+='<div class="crowley-sequence-edge">'+aspectDisclosure(countHarmonic(step.count).aspect,'count','Count '+step.count+' · '+(step.direction<0?'←':'→'))+'</div>';
      html+=closes?'<div class="crowley-cycle-return" data-crowley-cycle-return="'+escapeText(step.to)+'">↶<b>Returns to '+escapeText(cardTitle(step.to))+'</b></div>':cardReferenceArt(step.to);
      seen.add(step.to);
    });
    return '<div class="crowley-story-sequence" tabindex="0" aria-label="Continuous counting story">'+html+'</div>';
  }
  function sharedPairMarkup(steps){
    if(!steps.length)return '<p>No pairs visited yet.</p>';
    const ordered=steps.slice().sort((a,b)=>a.radius-b.radius);
    const left=ordered.slice().reverse().map(step=>cardReferenceArt(step.left,'−'+step.radius)).join('');
    const right=ordered.map(step=>cardReferenceArt(step.right,'+'+step.radius)).join('');
    return '<div class="crowley-pair-sequence" tabindex="0" aria-label="Paired cards around one Significator"><div class="crowley-pair-rail">'+left+cardReferenceArt(significatorId,'Significator')+right+'</div></div><div class="crowley-pair-key">'+ordered.map(step=>'<details><summary>Pair ±'+step.radius+' · '+escapeText(cardTitle(step.left))+' ↔ '+escapeText(cardTitle(step.right))+'</summary><div class="crowley-pair-relations">'+aspectDisclosure(pairHarmonic(step.radius).reference,'count','Each ↔ Significator')+aspectDisclosure(pairHarmonic(step.radius).between,'pair','Paired cards ↔ each other')+'</div>'+noteField('pair',step.radius,pairNotes[step.radius],'What does this pair clarify?')+'</details>').join('')+'</div>';
  }
  function narrativeStage(){return reviewStage||(!storyComplete()?'story':pairSteps.length<pairCount()?'pairs':'review');}
  function displayedStory(){
    const step=storyCursor>=0?storySteps[storyCursor]:null;
    return step?{from:activePacket.indexOf(step.from),to:activePacket.indexOf(step.to),count:step.count,direction:step.direction,note:storyCursor}:{from:anchor,to:targetIndex(),count:countValue,direction:countDirection,note:storySteps.length};
  }
  function operationFocusMarkup(){
    const op=OPERATIONS[operation-1],pair=pairHarmonic(pairRadius),view=displayedStory(),count=countHarmonic(view.count);
    const title={1:'Narrative Focus · IHVH',2:'Circumstance Focus · House',3:'Force Focus · Zodiac',4:'Decan Focus · 36-fold field',5:'Sephirotic Focus · Tree of Life'}[operation]||'Opening Focus';
    const [left,right]=pairIndices();
    const house=operation===2&&fieldIndex>=0?window.RelphiSkyConnector?.houseReference?.(fieldIndex+1):null;
    const fieldReference=house?'<details><summary>House reference</summary><p>'+escapeText([house.houseName,house.sign,house.referent,house.signReferent,house.fullReferent].filter(Boolean).join(' · '))+'</p></details>':'';
    const storyDone=storyComplete(),pairsDone=pairSteps.length>=pairCount(),stage=narrativeStage();
    const pairDiagram=left===undefined?'<p>No distinct pair is available in this packet.</p>':pairVisual(activePacket[left],activePacket[right],pair.radius);
    const prior=completedOperations.length?'<details class="crowley-prior-narrative"><summary>Previous main lines</summary>'+completedOperations.map(op=>'<p><b>Operation '+op.operation+' · '+escapeText(op.field)+'</b><br>'+escapeText(op.mainLines||'No written main lines.')+'</p>').join('')+'</details>':'';
    const storyReview=storySequenceMarkup(storySteps)+storySteps.map((step,i)=>noteField('story',i,storyNotes[i],'Step '+(i+1)+' · '+cardTitle(step.from)+' → '+cardTitle(step.to))).join('');
    const pairReview=sharedPairMarkup(pairSteps);
    return '<section class="relphi-focus-surface crowley-crafted-focus crowley-crafted-focus--op'+operation+'" data-narrative-stage="'+stage+'" aria-label="'+title+'"><header><span class="eyebrow relphi-eyebrow">'+escapeText(title)+'</span><h3 class="relphi-heading">'+escapeText(fieldLabel||op.field)+'</h3>'+fieldReference+prior+'</header><ol class="crowley-narrative-stages"><li aria-current="'+(stage==='story'?'step':'false')+'"><button type="button" data-crowley-stage="story">1 · Follow the story</button></li><li aria-current="'+(stage==='pairs'?'step':'false')+'"><button type="button" data-crowley-stage="pairs" '+(!storyDone?'disabled':'')+'>2 · Deepen the story</button></li><li aria-current="'+(stage==='review'?'step':'false')+'"><button type="button" data-crowley-stage="review" '+(!storyDone||!pairsDone?'disabled':'')+'>3 · Establish main lines</button></li></ol><div class="crowley-focus-modes"><article class="relphi-card" '+(stage!=='story'?'hidden':'')+'><div class="crowley-focus-heading"><b>Story Focus</b><span>Step '+(view.note+1)+'</span></div><div data-crowley-story-controls></div><div class="crowley-story-layout">'+cardReferent(view.from,'Current')+aspectDisclosure(count.aspect,'count','Count '+view.count+' · '+(view.direction<0?'←':'→')+' '+count.movement)+cardReferent(view.to,'Next')+'</div>'+noteField('story',view.note,storyNotes[view.note],'How does the next card develop the story?')+'</article><article class="relphi-card crowley-pair-focus" '+(stage!=='pairs'?'hidden':'')+'><div class="crowley-focus-heading"><b>Pair Focus</b><span>±'+pair.radius+'</span></div><div data-crowley-pair-controls></div>'+pairDiagram+noteField('pair',pair.radius,pairNotes[pair.radius],'What does this pairing confirm, complicate or clarify?')+'</article></div>'+(stage==='review'?'<section class="relphi-card crowley-main-lines"><h3>Establish the main lines</h3><p>Which themes recur? What do the pairs confirm or complicate?</p>'+noteField('main','main',mainLines,'Summarize the main lines in your own words.')+'</section>':'')+'<details class="crowley-focus-summary"><summary>Operation '+operation+' review · '+storySteps.length+' counts · '+pairSteps.length+' pairs</summary><h4>Continuous story</h4>'+storyReview+'<h4>Pairs around the Significator</h4>'+pairReview+'</details></section>';

  }
  // The native board can refit without changing the ritual narrative. Keep
  // the existing interactive focus DOM in that case, including open details
  // and the live note field; only a changed narrative needs a new render.
  const focusRenderKeys=new WeakMap();
  function renderOperationFocus(){
    const host=document.getElementById('crowleyOperationFocus');
    if(!host)return;
    if(phase!=='reading')return;
    const markup=operationFocusMarkup();
    const structuralKey=markup.replace(/(<textarea\b[^>]*>)[\s\S]*?(<\/textarea>)/g,'$1$2');
    if(focusRenderKeys.get(host)===structuralKey)return;
    focusRenderKeys.set(host,structuralKey);
    const box=host.closest('#crowleyHarmonicGuide');
    const storyControls=box.querySelector('.crowley-story-controls'),pairControls=box.querySelector('.crowley-pair-controls');
    host.innerHTML=markup;
    host.querySelector('[data-crowley-story-controls]')?.append(storyControls);
    host.querySelector('[data-crowley-pair-controls]')?.append(pairControls);
    const registry=window.RelphiGlyphRegistry,component=window.RelphiGlyphComponent;
    host.querySelectorAll('[data-crowley-aspect-glyph]').forEach(svg=>{
      const id=svg.dataset.crowleyAspectGlyph,entry=registry?.get?.(id)||registry?.resolve?.(id);
      if(entry&&component?.draw)component.draw(svg,entry.id,{radius:13,padding:1,color:'currentColor'}).catch(()=>{});
    });
  }
  function readingReferenceMarkup(){
    const entries=[];
    const sky=window.RelphiSkyConnector;
    if(operation===2&&sky&&fieldIndex>=0){
      const h=sky.houseReference(fieldIndex+1);
      entries.push('<article class="relphi-reference-tile"><div class="relphi-reference-token"><span class="house-medallion">'+h.houseNumber+'</span><span>'+h.glyph+' '+h.sign+'</span></div><p class="relphi-reference-detail"><b>'+h.houseName+'</b> · '+h.referent+'</p><p class="relphi-reference-detail">'+h.signReferent+'</p><p class="relphi-reference-detail">'+h.fullReferent+'</p></article>');
    }
    const count=countHarmonic(countValue),pair=pairHarmonic(pairRadius);
    entries.push('<article class="relphi-reference-tile"><div class="relphi-reference-token"><span>'+count.aspect.angle+'°</span><span>'+count.aspect.name+' · H'+count.aspect.harmonic+'</span></div><p class="relphi-reference-detail">'+interpretiveRelation(count.aspect,'count')+'</p></article>');
    entries.push('<article class="relphi-reference-tile"><div class="relphi-reference-token"><span>Pair ±'+pair.radius+'</span><span>Three-body Pair Focus</span></div><p class="relphi-reference-detail"><b>Each card ↔ Significator:</b> '+pair.reference.name+' '+pair.reference.angle+'° (H'+pair.reference.harmonic+'). '+interpretiveRelation(pair.reference,'count')+'</p><p class="relphi-reference-detail"><b>Paired card ↔ paired card:</b> '+pair.between.name+' '+pair.between.angle+'° (H'+pair.between.harmonic+'). '+interpretiveRelation(pair.between,'pair')+'</p><p class="relphi-reference-detail"><b>Midpoint:</b> the Significator is the structural halfway point between the equidistant cards.</p></article>');
    return '<div class="relphi-reading-reference"><strong>Reading Reference</strong><p class="relphi-reference-detail">Symbols and referents participating in this operation.</p><div class="relphi-reading-reference-grid">'+entries.join('')+'</div></div>';
  }
  function clearMarks(){
    items().forEach(el=>{el.classList.remove('crowley-anchor','crowley-target','crowley-pair','crowley-pair-front','crowley-pair-behind');el.removeAttribute('data-crowley-aspect');el.removeAttribute('data-crowley-reference-aspect');el.removeAttribute('data-crowley-between-aspect');el.querySelector('.crowley-felt-marker')?.remove();});
  }
  function markFeltCard(cards,index,label,color,kind){
    const card=cards.find(el=>Number(el.dataset.rowIndex)===index);
    if(!card)return;
    // The marker is part of the native card envelope, so it follows board pan,
    // zoom, rotation and re-render without a second projection or controller.
    const marker=document.createElement('span');
    marker.className='crowley-felt-marker';marker.dataset.crowleyFeltRole=kind;
    marker.style.setProperty('--crowley-marker-color',color);
    marker.textContent=label;
    card.appendChild(marker);
  }
  function mark(){
    clearMarks();
    const cards=items(),stage=narrativeStage();
    if(phase==='reading'&&cards.length){
      if(stage==='story'){
        const view=displayedStory(),color=aspectColor(countHarmonic(view.count).aspect);
        if(view.from===view.to)markFeltCard(cards,view.from,'1 ↻ '+view.count,color,'count-return');
        else{
          markFeltCard(cards,view.from,'1 '+(view.direction<0?'←':'→'),'#171412','count-origin');
          markFeltCard(cards,view.to,String(view.count),color,'count-destination');
        }
        // Enumerate inclusive counting along the exact same native ring/packet
        // traversal as targetIndex(), including wraparound and the central card.
        let at=view.from;
        const visited=new Set([view.from,view.to]);
        for(let n=2;n<view.count;n++){
          if(operation===4&&activePacket.length===37){
            at=at===0?(view.direction>0?1:36):1+wrapIndex(at-1+view.direction,36);
          }else at=wrapIndex(at+view.direction,activePacket.length);
          if(!visited.has(at)){markFeltCard(cards,at,String(n),color,'count-intermediate');visited.add(at);}
        }
      }else if(stage==='pairs'){
        const [left,right]=pairIndices(),pair=pairHarmonic(pairRadius),color=aspectColor(pair.between);
        markFeltCard(cards,significatorAnchor,'S','#171412','significator');
        if(left!==undefined){markFeltCard(cards,left,'−'+pairRadius,color,'pair-left');markFeltCard(cards,right,'+'+pairRadius,color,'pair-right');}
      }
    }
    const op=OPERATIONS[operation-1];
    const opStatus=document.getElementById('crowleyOperationStatus');
    if(opStatus) opStatus.textContent='Operation '+op.n+' · '+op.name;
    renderOperationFocus();
  }
  function countOptions(){
    const values=[
      [3,'Elemental trump · count 3'],[4,'Knight / Queen / Prince · count 4'],[7,'Princess · count 7'],
      [9,'Planetary trump · count 9'],[11,'Ace · count 11'],[12,'Zodiacal trump · count 12'],
      [2,'Pip 2'],[3,'Pip 3'],[4,'Pip 4'],[5,'Pip 5'],[6,'Pip 6'],[7,'Pip 7'],[8,'Pip 8'],[9,'Pip 9'],[10,'Pip 10']
    ];
    return values.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('');
  }
  function domainMatches(query){
    const tokens=String(query||'').toLowerCase().split(/[,;]+|\s+or\s+/).map(value=>value.trim()).filter(Boolean);
    if(!tokens.length)return DOMAINS;
    return DOMAINS.filter(domain=>{
      const haystack=[domain.id,domain.letter,domain.element,domain.suit,domain.core,domain.explain,...domain.terms].join(' ').toLowerCase();
      return tokens.some(token=>haystack.includes(token));
    });
  }
  function domainCardsMarkup(query){
    const matches=domainMatches(query);
    if(!matches.length)return '<p class="crowley-domain-empty">No direct match. Try a broader word such as work, love, conflict, money, home, career, relationship, or legal.</p>';
    return matches.map(domain=>'<button type="button" class="crowley-domain-card relphi-card" data-crowley-domain="'+domain.id+'" aria-pressed="'+(expectedDomain===domain.id?'true':'false')+'"><span class="crowley-domain-token"><b>'+domain.letter+'</b><small>'+domain.element+' · '+domain.suit+'</small></span><strong>'+domain.core+'</strong><span>'+domain.explain+'</span></button>').join('');
  }
  function renderDomainFilter(box){
    const input=box?.querySelector('#crowleyDomainSearch'),host=box?.querySelector('#crowleyDomainResults'),selected=box?.querySelector('#crowleyDomainSelection');
    if(host)host.innerHTML=domainCardsMarkup(input?.value||'');
    if(selected){
      const domain=DOMAINS.find(item=>item.id===expectedDomain);
      selected.textContent=domain?(domainLocked?'Committed domain: ':'Selected: ')+domain.letter+' · '+domain.element+' — '+domain.core:'No domain selected yet.';
    }
  }
  function cutControlsMarkup(button,first=false){
    return '<div class="crowley-controls relphi-toolbar" data-crowley-cut-controls><label class="relphi-field">Cut position<input '+(first?'id="crowleyCutRange" ':'')+'class="relphi-range" data-crowley-cut-range type="range" min="1" max="77" value="'+cutPosition+'"></label><label class="relphi-field">Position<input '+(first?'id="crowleyCutNumber" ':'data-crowley-stage-cut ')+'class="relphi-input" data-crowley-cut-number type="number" min="1" max="77" value="'+cutPosition+'"></label>'+button+'</div>';
  }
  function syncCutControls(scope){
    scope?.querySelectorAll('[data-crowley-cut-range],[data-crowley-cut-number]').forEach(input=>input.value=String(cutPosition));
  }
  function bindCutControls(box){
    function update(event){
      const input=event.target,controls=input.closest('[data-crowley-cut-controls]');
      if(!controls||!(phase==='cut'||(phase==='stage'&&stageStep==='cut')))return;
      if(!input.matches('[data-crowley-cut-range],[data-crowley-cut-number]'))return;
      if(input.value===''&&event.type==='input')return;
      cutPosition=Math.max(1,Math.min(77,Math.trunc(Number(input.value)||1)));
      controls.querySelector('[data-crowley-cut-range]').value=String(cutPosition);
      if(event.type==='change'||input.matches('[data-crowley-cut-range]'))controls.querySelector('[data-crowley-cut-number]').value=String(cutPosition);
      persist();
    }
    box.addEventListener('input',update);
    box.addEventListener('change',update);
  }
  function domainGateMarkup(){
    return '<fieldset id="crowleyDomainGate" class="relphi-fieldset"><legend>Operation I · Question domain</legend>'+
      '<div id="crowleySignificatorStep"><div class="crowley-step-heading"><strong>Significator</strong><span>Choose the card that represents the Querent, using your knowledge or judgment of their character rather than physical characteristics.</span></div><div class="crowley-controls relphi-toolbar"><button id="crowleyDrawSignificator" class="relphi-button" type="button">Draw digitally</button><label class="relphi-field">Find a card<input id="crowleySignificatorSearch" class="relphi-input" type="search" autocomplete="off" placeholder="Card name"></label></div><div id="crowleySignificatorResults"></div><p id="crowleySignificatorStatus" aria-live="polite">No Significator selected.</p></div>'+
      '<div id="crowleyDomainStep" hidden><div class="crowley-significator-memory"><span><small>Significator</small><strong id="crowleyPersistentSignificator"></strong></span><button type="button" id="crowleyChangeSignificator" class="relphi-button">Change</button></div>'+
        '<div id="crowleyDomainPicker"><div class="crowley-step-heading"><strong>Question domain</strong><span>Choose the domain that best contains the question before the Significator is located in the four packets.</span></div>'+
        '<details class="crowley-domain-help"><summary>Why four domains?</summary><p>The First Operation divides the deck into four IHVH packets, corresponding in sequence to Fire, Water, Air, and Earth. The choices below are the four question domains used to predict which packet will contain the Significator.</p></details>'+
        '<label class="relphi-field crowley-domain-search">Search by subject<input id="crowleyDomainSearch" class="relphi-input" type="search" autocomplete="off" placeholder="Career, romance, conflict, rent, home…"></label><div id="crowleyDomainResults" class="crowley-domain-results">'+domainCardsMarkup('')+'</div></div><input id="crowleyExpectedDomain" type="hidden" value=""><p id="crowleyDomainSelection" class="crowley-domain-selection">No domain selected yet.</p><div id="crowleyDomainCommitRow" class="crowley-controls relphi-toolbar"><button id="crowleyLockDomain" class="relphi-button relphi-button--primary" type="button">Commit domain</button></div></div>'+
      '<div id="crowleyDomainReveal" hidden><div id="crowleyInvocationStep"><div class="crowley-step-heading"><strong>Invocation</strong><span>Say the invocation before Relphi shuffles the deck.</span></div><blockquote class="crowley-invocation relphi-card relphi-card--soft">I invoke thee, I A O, that thou wilt send H R U, the great Angel that is set over the operations of this Secret Wisdom, to lay his hand invisibly upon these consecrated cards of art, that thereby we may obtain true knowledge of hidden things, to the glory of thine ineffable Name. Amen.</blockquote><button type="button" id="crowleyInvoke" class="relphi-button relphi-button--primary">Invocation complete · shuffle</button></div>'+
      '<div id="crowleyCutStep" hidden><div class="crowley-step-heading"><strong>Querent cut</strong><span>Choose where to cut the shuffled deck. Relphi then makes the Reader’s cuts to form the four IHVH packets.</span></div>'+cutControlsMarkup('<button type="button" id="crowleyMakeCut" class="relphi-button relphi-button--primary">Make cut</button>',true)+'<p><b>Significator packet:</b> <span id="crowleyActualDomain">Awaiting cuts</span></p></div>'+
      '<div id="crowleyFailureStep" class="crowley-failure-step" hidden><div class="crowley-failure-result"><span><small>Found in</small><strong id="crowleyFoundPacket">—</strong></span><span><small>Expected</small><strong id="crowleyExpectedPacket">—</strong></span></div><p>The divination is abandoned. Operation I has no cognate-domain second chance.</p></div></div><p id="crowleyDomainStatus" aria-live="polite"></p></fieldset>';
  }


  function choiceOptions(items,placeholder){
    return '<option value="">'+placeholder+'</option>'+items.map((item,index)=>'<option value="'+index+'">'+(index+1)+' · '+item[0]+' — '+item[1]+'</option>').join('');
  }
  function syncPacketControls(box,packet){
    activePacket=Array.isArray(packet)?packet.slice():[];
    const anchorSelect=box?.querySelector('#crowleyAnchor');
    if(anchorSelect){
      anchorSelect.innerHTML=activePacket.map((id,index)=>'<option value="'+index+'">'+(index+1)+' · '+(window.RelphiTarotLedgerBridge?.titleFor?.(id)||id)+'</option>').join('');
      anchorSelect.value=String(anchor);
    }
    const pairSelect=box?.querySelector('#crowleyPair');
    if(pairSelect){
      const max=Math.max(0,Math.floor((activePacket.length-1)/2));
      pairSelect.innerHTML=Array.from({length:max},(_,i)=>'<option value="'+(i+1)+'">±'+(i+1)+'</option>').join('');
      pairRadius=Math.max(1,Math.min(pairRadius,max));
      pairSelect.value=String(pairRadius);
      pairSelect.disabled=max===0;
    }
    syncCurrentCardCount(box);
    const count=box?.querySelector('#crowleyCount');if(count)count.disabled=true;
  }
  function syncCurrentCardCount(box){
    const id=activePacket[anchor];
    const derived=window.RelphiTarotLedgerBridge?.openingKeyCountForCard?.(id);
    if(Number.isFinite(derived)){
      countValue=derived;
      const count=box?.querySelector('#crowleyCount');
      if(count)count.value=String(derived);
    }
  }
  function operationStageMarkup(op){
    const source=op===2?HOUSES:op===3?SIGNS:op===5?SEPHIROTH:null;
    const noun=op===2?'house':op===3?'sign':op===5?'Sephira':'';
    const heading=OPERATIONS[op-1];
    if(op===4){
      return '<fieldset class="relphi-fieldset crowley-operation-stage" data-crowley-operation-stage="4"><legend>Operation IV · Penultimate Aspects</legend>'+
        '<p>Reshuffle the full deck, invoke, and let the Querent cut. Relphi then locates the Significator and takes the <b>36 cards following it</b> in preserved deck order.</p>'+
        '<blockquote class="crowley-invocation relphi-card relphi-card--soft">I invoke thee, I A O, that thou wilt send H R U, the great Angel that is set over the operations of this Secret Wisdom, to lay his hand invisibly upon these consecrated cards of art, that thereby we may obtain true knowledge of hidden things, to the glory of thine ineffable Name. Amen.</blockquote>'+
        '<button type="button" class="relphi-button relphi-button--primary" data-crowley-fresh-deck>Invocation complete · shuffle</button>'+
        '<div class="crowley-stage-cut" hidden>'+cutControlsMarkup('<button type="button" class="relphi-button relphi-button--primary" data-crowley-build-ring>Make cut · form 36-card ring</button>')+'</div>'+
        '<p class="crowley-stage-status" aria-live="polite"></p></fieldset>';
    }
    if(!source)return '';
    const special=op===5
      ? 'Choose the Sephira where you expect the Significator before looking. Crowley explicitly notes that failure here does <b>not necessarily</b> mean the divination has gone astray.'
      : 'Choose the '+noun+' where you expect the Significator <b>before looking</b>. If it is absent, you may test one cognate '+noun+'. A second failure abandons the divination.';
    return '<fieldset class="relphi-fieldset crowley-operation-stage" data-crowley-operation-stage="'+op+'"><legend>Operation '+op+' · '+heading.name+'</legend>'+
      '<p>'+special+'</p>'+
      '<label class="relphi-field">Expected '+noun+'<select class="relphi-select" data-crowley-expected-stack>'+choiceOptions(source,'Choose '+noun)+'</select></label>'+
      '<blockquote class="crowley-invocation relphi-card relphi-card--soft">I invoke thee, I A O, that thou wilt send H R U, the great Angel that is set over the operations of this Secret Wisdom, to lay his hand invisibly upon these consecrated cards of art, that thereby we may obtain true knowledge of hidden things, to the glory of thine ineffable Name. Amen.</blockquote>'+
      '<button type="button" class="relphi-button relphi-button--primary" data-crowley-fresh-deck>Invocation complete · shuffle</button>'+
      '<div class="crowley-stage-cut" hidden>'+cutControlsMarkup('<button type="button" class="relphi-button relphi-button--primary" data-crowley-deal-stacks>Make cut · deal '+source.length+' stacks</button>')+'</div>'+
      '<div class="crowley-cognate-step" hidden><p>The Significator is not in your first choice. Choose one cognate '+noun+' for the permitted second test.</p><label class="relphi-field">Cognate '+noun+'<select class="relphi-select" data-crowley-second-stack>'+choiceOptions(source,'Choose cognate '+noun)+'</select></label><button type="button" class="relphi-button relphi-button--primary" data-crowley-test-second>Test cognate '+noun+'</button></div>'+
      '<div class="crowley-operation-five-failure" hidden><p>The Significator is not in the expected Sephira. In Operation V this does not necessarily invalidate the divination.</p><button type="button" class="relphi-button relphi-button--primary" data-crowley-use-actual>Proceed with the actual Sephira</button> <button type="button" class="relphi-button" data-crowley-abandon>Abandon</button></div>'+
      '<p class="crowley-stage-status" aria-live="polite"></p></fieldset>';
  }
  function faceDownPiles(labels,packets,rightToLeft=false){
    return '<div class="crowley-facedown-piles'+(rightToLeft?' is-ihvh':'')+'" aria-label="Face-down packets">'+labels.map((label,i)=>'<div class="crowley-facedown-pile"><img src="assets/tarot/rws/relphi-card-back.svg" alt="" aria-hidden="true"><b>'+escapeText(label)+'</b><small>'+packets[i].length+' cards</small></div>').join('')+'</div>';
  }
  function storyComplete(){
    if(!storySteps.length)return false;
    const last=storySteps[storySteps.length-1];
    return storySteps.some(step=>step.from===last.to);
  }
  function pairCount(){return Math.max(0,Math.floor((activePacket.length-1)/2));}
  function updateReadingControls(box){
    const storyDone=storyComplete(),pairsDone=pairSteps.length>=pairCount();
    box.querySelector('#crowleyAdvance').disabled=false;
    box.querySelector('#crowleyStoryPrevious').disabled=storyCursor===0||(!storySteps.length&&storyCursor<0);
    box.querySelector('#crowleyDirection').disabled=storyCursor>=0;
    box.querySelector('#crowleyAdvance').textContent=storyDone&&storyCursor===storySteps.length-1?'Continue to Pairing ›':'Next ›';
    box.querySelector('[data-crowley-pair-step="-1"]').disabled=pairRadius<=1;
    box.querySelector('[data-crowley-pair-step="1"]').disabled=pairRadius>=pairCount();
    box.querySelector('#crowleyRecordPair').disabled=!pairIndices().length;
    box.querySelector('#crowleyRecordPair').textContent=pairsDone&&pairRadius===pairCount()?'Review Main Lines ›':'Next ›';
    box.querySelector('#crowleyMainLinesCorrect').disabled=!storyDone||!pairsDone||narrativeStage()!=='review'||!box.querySelector('input[name="crowleyAccuracy"]:checked');
    box.querySelector('#crowleyMainLinesCorrect').closest('fieldset').hidden=narrativeStage()!=='review'||!storyDone||!pairsDone;
    box.querySelector('#crowleyReadingProgress').textContent=(storyDone?'Story complete':storySteps.length+' counting steps recorded')+' · '+pairSteps.length+' of '+pairCount()+' pairs recorded'+(storyDone&&pairsDone?' · ready for the accuracy test.':'');
  }
  // Presentation only: all packet sizes come from the already committed
  // native Ledger cut result. No shuffle, entropy or card identities here.
  let cutPresentation=null;
  function cutFrames(op,q,result){
    const frames=[
      {base:[[325,78-q]],n:q,from:325,to:230,label:'Querent lifts the top portion'},
      {base:[[230,q]],n:78-q,from:325,to:230,combine:true,label:'Original bottom goes on top'},
      {base:[],n:78,from:230,to:325,label:'Return the deck to the Reader'}
    ];
    if(op===1){
      const a=result.firstCut,b=78-a,c=result.rightCut,d=result.leftCut;
      frames.push(
        {base:[[325,b]],n:a,from:325,to:230,label:'Reader cuts the deck'},
        {base:[[230,a],[325,b-c]],n:c,from:325,to:135,label:'Right pile · lift to the far left'},
        {base:[[135,c],[230,a-d],[325,b-c]],n:d,from:230,to:40,label:'Middle pile · lift to the far left'}
      );
    }
    return frames;
  }
  function cutAnimationAllowed(){
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  function finishCutPresentation(box){
    if(!cutPresentation)return;
    cancelAnimationFrame(cutPresentation.raf);
    cutPresentation.surface?.remove();
    cutPresentation=null;
    if(box.isConnected&&active())renderPhase(box);
  }
  function playCutPresentation(box,op,q,result){
    if(!cutAnimationAllowed()){renderPhase(box);return;}
    const workspace=root()?.querySelector('.card-row-workspace');
    if(!workspace){renderPhase(box);return;}
    const frames=cutFrames(op,q,result);
    const surface=document.createElement('section');
    surface.className='crowley-cut-presentation';
    surface.setAttribute('aria-label','Cut animation');
    surface.innerHTML='<svg viewBox="0 0 420 230" role="img" aria-label="Face-down deck and packet movement"><g></g></svg><div class="crowley-cut-caption" aria-live="polite"></div>';
    workspace.appendChild(surface);
    const svg=surface.querySelector('svg'),g=svg.querySelector('g'),caption=surface.querySelector('.crowley-cut-caption');
    const ns='http://www.w3.org/2000/svg';
    const make=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));parent.appendChild(el);return el;};
    function pile(x,y,n,label=''){
      const group=make('g',{transform:'translate('+x+' '+y+')'},g);
      for(let i=n-1;i>=0;i--)make('rect',{x:i*.10,y:-i*.38,width:79,height:137,rx:3,fill:'#ddc5a1',stroke:'#735139','stroke-width':.6},group);
      make('image',{href:'assets/tarot/rws/relphi-card-back.svg',width:79,height:137,preserveAspectRatio:'none'},group);
      const text=make('text',{x:39.5,y:153,fill:'#fff0d5','text-anchor':'middle','font-size':11},group);
      text.textContent=(label?label+' · ':'')+n;
      return group;
    }
    cutPresentation={surface,raf:0};
    const host=box.querySelector('#crowleyMethodStage');
    host.innerHTML='<fieldset class="relphi-fieldset"><legend>Querent and Reader</legend><p>Watch the cut on the felt. The cards remain face down.</p><button type="button" class="relphi-button relphi-button--primary" data-crowley-finish-cut disabled>Continue</button></fieldset>';
    const continueButton=host.querySelector('[data-crowley-finish-cut]');
    continueButton.addEventListener('click',()=>finishCutPresentation(box));
    box.querySelector('#crowleyDomainGate').hidden=true;
    surface.scrollIntoView({block:'nearest'});
    let started=null,lastStage=-1,moving=null,combined=false;
    function tick(now){
      if(!cutPresentation||cutPresentation.surface!==surface)return;
      if(!surface.isConnected||!active()){finishCutPresentation(box);return;}
      if(!cutAnimationAllowed()){finishCutPresentation(box);return;}
      if(started===null)started=now;
      const elapsed=now-started,i=Math.min(frames.length-1,Math.floor(elapsed/1250)),frame=frames[i];
      const t=Math.max(0,Math.min(1,(elapsed-i*1250-100)/1000)),u=t*t*(3-2*t);
      if(i!==lastStage){
        g.replaceChildren();
        frame.base.forEach(([x,n])=>pile(x,65,n));
        moving=pile(frame.from,65,frame.n);
        combined=false;caption.textContent=frame.label;lastStage=i;
      }
      if(frame.combine&&t===1){
        if(!combined){g.replaceChildren();pile(230,65,78);combined=true;}
      }else if(moving){
        moving.setAttribute('transform','translate('+(frame.from+(frame.to-frame.from)*u)+' '+(65-30*Math.sin(Math.PI*u))+')');
      }
      if(elapsed>=frames.length*1250){
        g.replaceChildren();
        if(op===1){
          result.packets.slice().reverse().forEach((p,j)=>pile(25+j*95,65,p.length,['h','V','H','Y'][j]));
          caption.textContent='Four packets established · right to left';
        }else{pile(325,65,78);caption.textContent='Querent’s cut complete';}
        continueButton.disabled=false;
        return;
      }
      cutPresentation.raf=requestAnimationFrame(tick);
    }
    cutPresentation.raf=requestAnimationFrame(tick);
  }
  function renderPhase(box){
    if(cutPresentation)return;
    if(!box)return;
    const enteredReading=phase==='reading'&&box.dataset.openingPhase!=='reading';
    box.dataset.openingPhase=phase;
    if(enteredReading)requestAnimationFrame(()=>window.RelphiDrawingBoardFlow?.fit?.());
    const gate=box.querySelector('#crowleyDomainGate');
    gate.hidden=!(phase==='domain'||phase==='invocation'||phase==='cut'||phase==='domain-test'||(phase==='failed'&&operation===1&&attemptFailed));
    if(!gate.hidden){
      rehydrateDomainGate(box);
      syncCutControls(gate);
    }
    const host=box.querySelector('#crowleyMethodStage');
    const mechanics=box.querySelector('#crowleyMechanics');
    mechanics.hidden=phase!=='reading';
    host.hidden=phase==='reading';
    box.querySelector('.crowley-method-intro').hidden=phase==='reading';
    if(phase==='domain-test'){
      host.innerHTML='<fieldset class="relphi-fieldset crowley-operation-stage"><legend>Operation I · Four face-down packets</legend>'+faceDownPiles(DOMAINS.map(d=>d.letter+' · '+d.element),operationStackResult.packets,true)+'<p>Your committed domain: <b>'+escapeText(DOMAINS.find(d=>d.id===expectedDomain)?.letter||expectedDomain)+'</b>. Test for the Significator before exposing any cards.</p><button class="relphi-button relphi-button--primary" id="crowleyTestDomain" type="button">Test the committed domain</button></fieldset>';
    }else if(phase==='validated'){
      host.innerHTML='<fieldset class="relphi-fieldset crowley-operation-stage"><legend>Operation '+operation+' · '+(operation===4?'Ring prepared':'Packet validated')+'</legend><p><b>'+escapeText(fieldLabel)+'</b> · '+(operation===4?'The preceding operations passed.':'The required Significator test passed or the final-operation exception was accepted.')+' Cards remain hidden.</p><button type="button" class="relphi-button relphi-button--primary" id="crowleyRevealPacket">Reveal '+(operation===4?'36-card ring':'validated packet')+'</button></fieldset>';
    }else if(phase==='stage'){
      host.innerHTML=operationStageMarkup(operation);
      const stage=host.querySelector('[data-crowley-operation-stage]');
      const expected=stage.querySelector('[data-crowley-expected-stack]');
      if(expected){expected.value=expectedStackIndex<0?'':String(expectedStackIndex);expected.disabled=stageStep!=='choose';}
      stage.querySelector('[data-crowley-fresh-deck]').disabled=stageStep!=='choose';
      const cut=stage.querySelector('.crowley-stage-cut');if(cut)cut.hidden=stageStep!=='cut';
      syncCutControls(stage);
      const cognate=stage.querySelector('.crowley-cognate-step');
      if(cognate){
        cognate.hidden=stageStep!=='cognate';
        const second=stage.querySelector('[data-crowley-second-stack]');
        second.value=secondStackIndex<0?'':String(secondStackIndex);
        Array.from(second.options).forEach(opt=>{if(opt.value!==''&&Number(opt.value)===expectedStackIndex)opt.disabled=true;});
      }
      const failure=stage.querySelector('.crowley-operation-five-failure');if(failure)failure.hidden=stageStep!=='sephira';
      const status=stage.querySelector('.crowley-stage-status');
      if(['test','cognate','sephira'].includes(stageStep)&&operationStackResult?.stacks){
        const source=operation===2?HOUSES:operation===3?SIGNS:SEPHIROTH;
        const piles=document.createElement('div');
        piles.innerHTML=faceDownPiles(source.map(item=>item[0]),operationStackResult.stacks);
        status.before(piles);
        if(stageStep==='test'){
          status.textContent='The packets are dealt face down. Test the committed '+(operation===2?'house':operation===3?'sign':'Sephira')+'.';
          status.insertAdjacentHTML('afterend','<button type="button" class="relphi-button relphi-button--primary" data-crowley-test-first>Test committed packet</button>');
        }
      }
      if(stageStep==='cut')status.textContent='Deck shuffled once and locked. The Querent now cuts.';
      if(stageStep==='cognate')status.textContent='First test failed. Choose one cognate '+(operation===2?'house':'sign')+' without revealing the actual stack.';
      if(stageStep==='sephira')status.textContent='The expected Sephira did not contain the Significator. The fifth operation permits continuing with the actual Sephira.';
    }else if(phase==='packet'||phase==='reading'){
      host.innerHTML='<fieldset class="relphi-fieldset crowley-operation-stage"><legend>Operation '+operation+' · '+OPERATIONS[operation-1].name+'</legend><p><b>'+escapeText(fieldLabel)+'</b> · '+escapeText(cardTitle(significatorId))+' is the Significator. '+activePacket.length+' cards are exposed in preserved order.</p>'+(phase==='packet'?'<button class="relphi-button relphi-button--primary" type="button" id="crowleyBeginStory">Begin card counting</button>':'')+'</fieldset>';
      if(phase==='reading'){
        const opSelect=box.querySelector('#crowleyOperation');opSelect.value=String(operation);
        box.querySelector('#crowleyDirection').value=String(countDirection);
        syncPacketControls(box,activePacket);
        box.querySelector('#crowleyAnchor').disabled=true;
        updateReadingControls(box);
      }
    }else if(phase==='failed'||phase==='complete'){
      const retry=phase==='failed'&&significatorId&&domainLocked&&DOMAINS.some(d=>d.id===expectedDomain);
      host.innerHTML='<fieldset class="relphi-fieldset crowley-operation-stage"><legend>Opening of the Key · '+(phase==='complete'?'Complete':'Abandoned')+'</legend><p>'+escapeText(terminalMessage)+'</p>'+(retry?'<p>Try Again begins a new Operation I with the same Significator and domain. A fresh invocation, shuffle and cut are required.</p>':'')+'<div class="relphi-toolbar">'+(retry?'<button type="button" class="relphi-button relphi-button--primary" id="crowleyTryAgain">Try Again</button>':'')+'<button type="button" class="relphi-button" id="relphiConcludeReading">Conclude</button></div><p>Conclude closes the reading. A new reading requires choosing the Significator and domain again.</p></fieldset>';
    }else host.innerHTML='';
    const history=box.querySelector('#crowleyCompletedOperations');
    if(history){
      history.hidden=phase!=='complete';
      history.innerHTML=phase==='complete'?'<h3 class="relphi-heading">Reading Summary</h3>'+completedOperations.map(item=>'<article class="crowley-completed-main-lines"><h4>Operation '+item.operation+' · '+escapeText(OPERATIONS[item.operation-1].name)+'</h4><small>'+escapeText(item.field)+'</small><p>'+escapeText(item.mainLines||'No written main lines.')+'</p><details><summary>Recorded story and pairs</summary><h5>Story</h5><ol>'+item.story.map((step,i)=>'<li>'+escapeText(cardTitle(step.from))+' → '+escapeText(cardTitle(step.to))+' · count '+step.count+(item.storyNotes?.[i]?'<p>'+escapeText(item.storyNotes[i])+'</p>':'')+'</li>').join('')+'</ol><h5>Pairs</h5><ol>'+item.pairs.map(step=>'<li>'+escapeText(cardTitle(step.left))+' ↔ '+escapeText(cardTitle(step.right))+(item.pairNotes?.[step.radius]?'<p>'+escapeText(item.pairNotes[step.radius])+'</p>':'')+'</li>').join('')+'</ol></details></article>').join(''):'';
    }
    mark();
  }
  function renderOperationStage(box,op){
    operation=op;phase='stage';stageStep='choose';cutPosition=39;fieldIndex=-1;fieldLabel='';
    anchor=0;significatorAnchor=0;activePacket=[];storySteps=[];pairSteps=[];storyNotes={};pairNotes={};mainLines='';reviewStage='';storyCursor=-1;
    operationDeckState=null;operationStackResult=null;expectedStackIndex=-1;secondStackIndex=-1;
    persist();ledgerBridge()?.hideOpeningSignificator?.();renderPhase(box);
    box?.querySelector('#crowleyMethodStage')?.scrollIntoView({block:'nearest'});
  }
  function validatePacket(box,label,index=-1){
    fieldLabel=label;fieldIndex=index;phase='validated';
    persist();renderPhase(box);
  }
  function revealValidatedPacket(box){
    if(phase!=='validated'||!operationStackResult)return false;
    const packet=operation===1?operationStackResult.packets[fieldIndex]:operation===4?[significatorId,...operationStackResult.ring]:operationStackResult.stacks[fieldIndex];
    return beginPacketReading(box,packet,fieldLabel,fieldIndex);
  }
  function beginPacketReading(box,packet,label,index=-1){
    if(phase!=='validated')return false;
    const ids=Array.isArray(packet)?packet.slice():[];
    if(!ledgerBridge()?.showOpeningPacket?.(ids,{operation,significatorId,field:label})){
      const status=box.querySelector('.crowley-stage-status')||box.querySelector('#crowleyDomainStatus');
      if(status)status.textContent='The validated packet could not be displayed. Your current operation remains locked.';
      return false;
    }
    activePacket=ids;significatorAnchor=ids.indexOf(significatorId);anchor=significatorAnchor;
    fieldLabel=label;fieldIndex=index;pairRadius=1;countDirection=1;storySteps=[];pairSteps=[];storyNotes={};pairNotes={};mainLines='';reviewStage='';storyCursor=-1;
    phase=operation===1?'packet':'reading';
    attemptFailed=false;
    syncCurrentCardCount(box);
    persist();renderPhase(box);
    return true;
  }
  function abandonOperation(box,message){
    phase='failed';terminalMessage=message;
    persist();ledgerBridge()?.hideOpeningSignificator?.();renderPhase(box);clearMarks();
  }
  function completeOperation(box){
    if(phase!=='reading'||!storyComplete()||pairSteps.length<pairCount())return;
    completedOperations.push({operation,field:fieldLabel,packet:activePacket.slice(),story:storySteps.slice(),pairs:pairSteps.slice(),storyNotes:{...storyNotes},pairNotes:{...pairNotes},mainLines});
    if(operation<5){renderOperationStage(box,operation+1);return;}
    phase='complete';terminalMessage='All five operations have been completed in sequence.';
    persist();renderPhase(box);clearMarks();
  }
  function bindOperationStages(box){
    const host=box.querySelector('#crowleyMethodStage');if(!host||host.dataset.crowleyBound==='true')return;
    host.dataset.crowleyBound='true';
    host.addEventListener('change',event=>{
      if(phase!=='stage')return;
      if(stageStep==='choose'&&event.target.matches('[data-crowley-expected-stack]'))expectedStackIndex=event.target.value===''?-1:Number(event.target.value);
      if(stageStep==='cognate'&&event.target.matches('[data-crowley-second-stack]'))secondStackIndex=event.target.value===''?-1:Number(event.target.value);
      persist();
    });
    host.addEventListener('click',event=>{
      const button=event.target.closest('button');if(!button)return;
      if(button.id==='relphiConcludeReading'&&['failed','complete'].includes(phase)){window.RelphiDrawingBoardFlow?.conclude?.();return;}
      if(button.id==='crowleyTryAgain'&&phase==='failed'){restartAttempt(box);return;}
      if(button.id==='crowleyTestDomain'&&phase==='domain-test'){
        const result=operationStackResult;
        revealedDomain=result.packet;
        if(revealedDomain===expectedDomain)validatePacket(box,DOMAINS[result.packetIndex].letter+' · '+DOMAINS[result.packetIndex].element,result.packetIndex);
        else{attemptFailed=true;abandonOperation(box,'The Significator was found in '+revealedDomain+', not '+expectedDomain+'. Operation I has no second chance.');}
        return;
      }
      if(button.id==='crowleyRevealPacket'&&phase==='validated'){revealValidatedPacket(box);return;}
      if(button.id==='crowleyBeginStory'&&phase==='packet'){phase='reading';persist();renderPhase(box);return;}
      if(phase!=='stage')return;
      const ledger=ledgerBridge(),stage=host.querySelector('[data-crowley-operation-stage]'),status=host.querySelector('.crowley-stage-status');
      if(button.matches('[data-crowley-fresh-deck]')&&stageStep==='choose'){
        if(operation!==4&&expectedStackIndex<0){status.textContent='Choose the expected '+(operation===2?'house':operation===3?'sign':'Sephira')+' before shuffling.';return;}
        const prepared=ledger?.openingKeyFreshDeck?.(significatorId);
        if(prepared?.deck?.length!==78){status.textContent='Could not prepare the full deck.';return;}
        operationDeckState=prepared.deck.slice();stageStep='cut';persist();renderPhase(box);return;
      }
      if(button.matches('[data-crowley-deal-stacks]')&&stageStep==='cut'){
        if(!operationDeckState)return;
        const cutDeck=ledger?.openingKeyQuerentCut?.(operationDeckState,cutPosition);
        const count=operation===5?10:12;
        operationStackResult=ledger?.openingKeyDealStacks?.(cutDeck,count,significatorId);
        if(!operationStackResult||operationStackResult.stackIndex<0){status.textContent='The Significator could not be located in the dealt stacks.';return;}
        stageStep='test';persist();playCutPresentation(box,operation,cutPosition,operationStackResult);return;
      }
      if(button.matches('[data-crowley-test-first]')&&stageStep==='test'){
        if(!operationStackResult)return;
        const actual=operationStackResult.stackIndex,source=operation===2?HOUSES:operation===3?SIGNS:SEPHIROTH;
        if(actual===expectedStackIndex){stageStep='first-passed';validatePacket(box,source[actual][0],actual);}
        else{stageStep=operation===5?'sephira':'cognate';persist();renderPhase(box);}
        return;
      }
      if(button.matches('[data-crowley-test-second]')&&stageStep==='cognate'){
        if(!operationStackResult||secondStackIndex<0||secondStackIndex===expectedStackIndex){status.textContent='Choose a different cognate stack.';return;}
        const source=operation===2?HOUSES:SIGNS,actual=operationStackResult.stackIndex;
        if(secondStackIndex===actual){stageStep='cognate-passed';validatePacket(box,source[actual][0],actual);}
        else abandonOperation(box,'Second failure. The Significator is in neither the first choice nor the cognate choice.');
        return;
      }
      if(button.matches('[data-crowley-use-actual]')&&stageStep==='sephira'){
        const actual=operationStackResult.stackIndex;stageStep='sephira-accepted';validatePacket(box,SEPHIROTH[actual][0],actual);return;
      }
      if(button.matches('[data-crowley-abandon]')&&stageStep==='sephira'){
        abandonOperation(box,'The fifth operation was abandoned after the expected Sephira did not match.');return;
      }
      if(button.matches('[data-crowley-build-ring]')&&stageStep==='cut'){
        if(!operationDeckState)return;
        const cutDeck=ledger?.openingKeyQuerentCut?.(operationDeckState,cutPosition);
        const ring=ledger?.openingKeyRing36?.(cutDeck,significatorId);
        if(ring?.ring?.length!==36){status.textContent='The complete 36-card ring could not be formed.';return;}
        operationStackResult=ring;stageStep='ring-prepared';fieldLabel='Significator + 36-card ring';fieldIndex=-1;phase='validated';persist();playCutPresentation(box,operation,cutPosition,ring);
      }
    });
  }
  function installStyle(){
    if(document.getElementById('crowleyHarmonicStyle')) return;
    const s=document.createElement('style');s.id='crowleyHarmonicStyle';
    s.textContent=`
      /* Method CSS is geometry/state only. Reusable visual styling lives in relphi-design-system.css. */
      #crowleyHarmonicGuide{margin:.65rem 0;padding:.82rem!important;box-sizing:border-box;width:100%;max-width:100%;min-width:0;grid-template-columns:minmax(0,1fr)}
      #crowleyHarmonicGuide :where(fieldset,details,section,article,header,#crowleyMechanics,#crowleyOperationFocus,#crowleyMethodStage){min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
      #crowleyMechanics{grid-template-columns:minmax(0,1fr);gap:.35rem}
      #crowleyHarmonicGuide[data-opening-phase="reading"]{gap:.35rem}
      #crowleyOperationStatus,#crowleyReadingProgress{margin:0;line-height:1.25}
      #crowleyOperationStatus{font-weight:800}
      #crowleyReadingProgress{color:#655d56}
      #crowleyCompletedOperations{display:grid;gap:.65rem}
      #crowleyCompletedOperations[hidden]{display:none}
      .crowley-completed-main-lines{border-top:1px solid var(--relphi-board-line);padding-top:.65rem;min-width:0}
      .crowley-completed-main-lines h4{margin:0}
      .crowley-completed-main-lines p{white-space:pre-wrap}
      .crowley-completed-main-lines summary{cursor:pointer;font-size:.78rem}
      #crowleyHarmonicGuide[hidden],#crowleyMechanics[hidden],#crowleyDomainGate[hidden]{display:none!important}
      #crowleyHarmonicGuide>.eyebrow{margin:0 0 .18rem!important;font-size:.6rem!important;letter-spacing:.11em!important}
      #crowleyHarmonicGuide>.relphi-heading{margin:0!important;font-size:1.08rem!important;line-height:1.18!important}
      #crowleyHarmonicGuide .crowley-method-intro{margin:.28rem 0 .78rem!important;color:#655d56!important;font-size:.73rem!important;font-style:italic!important;line-height:1.45!important}
      #crowleyHarmonicGuide .crowley-controls{align-items:end}
      .crowley-controls:empty{display:none}
      #crowleyHarmonicGuide p{font-size:.73rem!important;line-height:1.45!important}
      #crowleyHarmonicStatus,#crowleyDomainStatus{margin:.6rem 0 0!important;color:#5d554f!important}
      #crowleyHarmonicGuide .crowley-invocation{margin:.55rem 0 .7rem!important;padding:.65rem!important;border-left:2px solid var(--relphi-board-red)!important;font-size:.72rem!important;line-height:1.5!important}
      #crowleyDomainGate{margin:0 0 .6rem!important;padding:.68rem!important;border-color:#ddd4cb!important}
      #crowleyDomainGate>legend{padding:0 .35rem!important;color:#514942!important;font-size:.72rem!important;font-weight:850!important}
      .crowley-step-heading{display:grid;gap:.15rem;margin:0 0 .55rem}
      .crowley-step-heading>strong{font-size:.82rem;line-height:1.2}
      .crowley-step-heading>span{max-width:66ch;color:#655d56;font-size:.71rem;line-height:1.45}
      .crowley-significator-memory{display:flex;align-items:center;justify-content:space-between;gap:.6rem;flex-wrap:wrap;margin:0 0 .72rem;padding:.48rem .55rem;border:1px solid #ded4cb;border-radius:8px;background:#fbf8f4}
      .crowley-significator-memory>span{display:grid;gap:.08rem}
      .crowley-significator-memory small{color:#746b64;font-size:.6rem;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
      .crowley-significator-memory strong{font-size:.78rem;line-height:1.2}
      .crowley-significator-memory button{min-height:1.9rem!important;padding:.3rem .52rem!important;font-size:.66rem!important}
      #crowleyDomainPicker[hidden],#crowleyDomainCommitRow[hidden],#crowleyChangeSignificator[hidden]{display:none}
      #crowleyDomainStep.is-committed{display:grid;grid-template-columns:minmax(0,1fr);gap:.2rem;margin-bottom:.7rem}
      #crowleyDomainStep.is-committed .crowley-significator-memory{margin:0;padding:.4rem .5rem}
      #crowleyDomainStep.is-committed .crowley-domain-selection{margin:.1rem 0;overflow-wrap:anywhere}
      .crowley-domain-help{margin:0 0 .62rem;border:1px solid #e1d8d0;border-radius:8px;background:#fcfaf7}
      .crowley-domain-help>summary{padding:.46rem .55rem;color:#514942;font-size:.68rem;font-weight:850;cursor:pointer}
      .crowley-domain-help>p{margin:0!important;padding:0 .55rem .55rem!important;color:#655d56!important;font-size:.67rem!important;line-height:1.45!important}
      .crowley-domain-search{display:grid;gap:.3rem;max-width:44rem;font-size:.68rem!important}
      .crowley-domain-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem;margin:.52rem 0}
      #crowleyDomainGate .crowley-domain-card{display:grid;gap:.22rem;min-width:0;padding:.52rem .58rem;text-align:left;cursor:pointer}
      #crowleyDomainGate .crowley-domain-card[aria-pressed="true"]{outline:2px solid var(--relphi-board-red);outline-offset:1px}
      #crowleyDomainGate .crowley-domain-card:disabled{cursor:default}
      #crowleyDomainResults.is-locked{opacity:.42;filter:grayscale(.22)}
      #crowleyDomainResults.is-locked .crowley-domain-card[aria-pressed="true"]{outline-color:#8d847d}
      .crowley-failure-step{display:grid;gap:.55rem;margin-top:.7rem;padding:.65rem;border:1px solid #d8cec5;border-radius:9px;background:#fbf8f4}
      .crowley-failure-step[hidden]{display:none!important}
      .crowley-failure-result{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}
      .crowley-failure-result>span{display:grid;gap:.08rem;padding:.5rem .55rem;border:1px solid #e1d8d0;border-radius:8px;background:#fff}
      .crowley-failure-result small{color:#746b64;font-size:.6rem;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
      .crowley-failure-result strong{font-size:.8rem}
      .crowley-failure-step>p{margin:0!important;font-weight:800!important;color:#4f4741!important}
      .crowley-retry-toggle{display:flex;align-items:center;gap:.4rem;color:#514942;font-size:.68rem;font-weight:800}
      .crowley-retry-toggle input{accent-color:var(--relphi-board-red)}
      .crowley-domain-token{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem}
      .crowley-domain-token small{color:#746b64;font-size:.6rem;font-weight:750}
      .crowley-domain-card>strong{font-size:.72rem!important;line-height:1.25!important}
      .crowley-domain-card>span:last-child{font-size:.65rem;line-height:1.38;color:#655d56}
      .crowley-domain-selection{margin:.3rem 0 .55rem;font-size:.68rem!important;font-weight:800}
      .crowley-domain-empty{grid-column:1/-1;margin:.2rem 0;color:#655d56}
      #crowleySignificatorResults{display:flex;gap:.35rem;flex-wrap:wrap;margin-top:.4rem}
      #shortListPanel .crowley-felt-marker{position:absolute;inset:0;z-index:90;box-sizing:border-box;border:9px solid var(--crowley-marker-color);border-radius:9px;box-shadow:inset 0 0 0 5px white,0 0 0 5px white;display:flex;align-items:flex-end;justify-content:center;padding:5px;background:transparent;color:white;text-shadow:0 1px 3px black;font-weight:900;font-size:52px;line-height:1;pointer-events:none}
      #shortListPanel .crowley-felt-marker[data-crowley-felt-role=count-intermediate]{border-width:5px;box-shadow:inset 0 0 0 3px white;font-size:36px}
      .crowley-accuracy-choice{display:grid;grid-template-columns:minmax(0,1fr);gap:.55rem;margin:.65rem 0}.crowley-accuracy-choice label{display:flex;align-items:center;gap:.5rem;min-height:2.75rem;overflow-wrap:anywhere}.crowley-accuracy-choice input{flex:none;accent-color:var(--relphi-board-red)}
      .crowley-narrative-stages button{background:transparent;border:0;padding:0;font:inherit;color:inherit;text-align:left;cursor:pointer}
      .crowley-cut-presentation{position:absolute;inset:0;z-index:80;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;align-items:center;justify-items:center;gap:.35rem;background:var(--row-table-bg,#7d1f28);color:#fff0d5;padding:.5rem;box-sizing:border-box;overflow:hidden}\n      .crowley-cut-presentation svg{display:block;width:100%;height:100%;min-height:0;min-width:0}\n      .crowley-cut-caption{font-size:.78rem;text-align:center;font-weight:700}\n      #crowleyOperationFocus{margin-top:0}
      .crowley-crafted-focus{display:grid;grid-template-columns:minmax(0,1fr);gap:.45rem;min-width:0;padding:.55rem;border:0;background:transparent}
      .crowley-crafted-focus header h3{margin:0}.crowley-crafted-focus header p{margin:.25rem 0 .55rem;max-width:72ch}
      .crowley-focus-modes{display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem}
      .crowley-focus-modes>article[hidden],#crowleyMechanics fieldset[hidden]{display:none}
      .crowley-narrative-stages{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));list-style:none;padding:0;margin:0;gap:.35rem;font-size:.7rem}
      .crowley-narrative-stages li{padding:.25rem;border-bottom:2px solid #ddd4cb;color:#655d56}
      .crowley-narrative-stages li[aria-current=step]{border-color:var(--relphi-board-red);color:#171412;font-weight:800}
      .crowley-narrative-note{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:.3rem;margin:.65rem 0;font-size:.73rem;font-weight:700}
      .crowley-narrative-note textarea{width:100%;box-sizing:border-box;resize:vertical;border:1px solid #d8cec5;border-radius:7px;padding:.5rem;font:inherit;font-weight:400;background:#fff}
      .crowley-story-sequence,.crowley-pair-sequence{overflow-x:auto;padding:.5rem 0;width:100%;min-width:0;max-width:100%;box-sizing:border-box;overscroll-behavior-inline:contain}
      .crowley-story-sequence,.crowley-pair-rail{display:flex;align-items:flex-start;gap:.5rem;min-width:0}
      .crowley-pair-rail{width:max-content;max-width:none;margin-inline:auto}
      .crowley-story-sequence>.crowley-focus-card,.crowley-pair-rail>.crowley-focus-card{flex:0 0 6.5rem;width:6.5rem}
      .crowley-sequence-edge{flex:0 0 5rem;align-self:center}
      .crowley-cycle-return{display:grid;gap:.25rem;flex:0 0 6rem;align-self:center;text-align:center;font-size:.72rem;color:#655d56}
      .crowley-pair-key{display:grid;grid-template-columns:minmax(0,1fr);gap:.35rem;margin:.5rem 0;min-width:0}
      .crowley-pair-key>details{border:1px solid #ddd4cb;border-radius:7px;padding:.5rem}
      .crowley-pair-key>details>summary{font-size:.72rem;cursor:pointer}
      .crowley-story-controls,.crowley-pair-controls{display:flex;flex-wrap:wrap;align-items:end;gap:.35rem;margin-bottom:.35rem}
      .crowley-story-controls [hidden]{display:none}
      .crowley-focus-heading{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.35rem}
      .crowley-focus-heading>span,.crowley-card-role,.crowley-review-index{font-size:.68rem;color:#655d56;font-weight:750}
      .crowley-story-layout,.crowley-pair-layout{display:grid;align-items:start;gap:.45rem;min-width:0}
      .crowley-story-layout{grid-template-columns:minmax(0,1fr) minmax(3.4rem,.65fr) minmax(0,1fr)}
      .crowley-pair-layout{grid-template-columns:repeat(3,minmax(0,1fr))}
      .crowley-focus-card{display:grid;justify-items:center;align-content:start;gap:.3rem;margin:0;min-width:0;text-align:center}
      .crowley-focus-card img{display:block;width:100%;max-width:7rem;height:auto;aspect-ratio:500/866;object-fit:contain;border-radius:4px;background:#f5eee4}
      .crowley-focus-card figcaption{display:grid;gap:.18rem;min-width:0;font-size:.76rem;overflow-wrap:anywhere}
      .crowley-focus-card small,.crowley-aspect-disclosure small{display:block;color:#655d56;font-size:.65rem}
      .crowley-focus-card summary,.crowley-aspect-disclosure summary{cursor:pointer;font-size:.67rem}
      .crowley-aspect-disclosure{min-width:0;border:1px solid var(--crowley-aspect);border-radius:8px;padding:.3rem;align-self:center}
      .crowley-aspect-disclosure summary{display:grid;justify-items:center;gap:.15rem;text-align:center;list-style:none;overflow-wrap:anywhere}
      .crowley-aspect-disclosure svg{width:1.8rem;height:1.8rem;color:var(--crowley-aspect)}
      .crowley-aspect-disclosure p{overflow-wrap:anywhere;margin:.4rem 0 0}
      .crowley-pair-lines{display:block;width:100%;height:1.65rem}
      .crowley-pair-relations{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem}
      .crowley-visual-review{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:.7rem}
      .crowley-visual-review>li{border:1px solid var(--relphi-board-line);border-radius:8px;padding:.65rem;min-width:0}
      .crowley-review-index{display:block;margin-bottom:.5rem}
      .crowley-facedown-piles{display:grid;grid-template-columns:repeat(auto-fit,minmax(5rem,1fr));gap:.45rem;margin:.65rem 0}
      .crowley-facedown-piles.is-ihvh{direction:rtl;grid-template-columns:repeat(4,minmax(0,1fr))}
      .crowley-facedown-piles.is-ihvh .crowley-facedown-pile{direction:ltr;overflow-wrap:anywhere}
      .crowley-facedown-pile{display:grid;justify-items:center;align-content:center;gap:.2rem;min-height:5rem;padding:.4rem;border:1px solid #d6ba88;border-radius:6px;background:#fff8e9;color:#601820;text-align:center}
      .crowley-facedown-pile img{display:block;width:1.5rem;height:auto;aspect-ratio:500/866;border-radius:3px}
      .crowley-facedown-pile b,.crowley-facedown-pile small{font-size:.7rem}
      .crowley-focus-summary summary{cursor:pointer;font-weight:800}
      @media(max-width:720px){#crowleyHarmonicGuide{padding:.6rem!important}.crowley-crafted-focus{padding:0}.crowley-focus-modes>article{padding:.6rem}.crowley-story-layout{grid-template-columns:minmax(0,1fr) minmax(4.75rem,.8fr) minmax(0,1fr)}.crowley-story-layout .crowley-aspect-disclosure b{font-size:.68rem;overflow-wrap:normal}.crowley-story-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.crowley-story-controls .relphi-field:not([hidden]){grid-column:1/-1}.crowley-story-controls .relphi-button,.crowley-pair-controls .relphi-button{min-height:2.75rem}.crowley-focus-card figcaption{font-size:.8rem}.crowley-focus-modes,.crowley-domain-results{grid-template-columns:minmax(0,1fr)}.crowley-failure-result{grid-template-columns:1fr 1fr}.crowley-significator-memory{align-items:center}.crowley-step-heading>span{font-size:.7rem}}
    `;
    document.head.appendChild(s);
  }
  function syncSignificatorFromBoard(box){
    if(!box)return;
    if(!significatorId)significatorId=storedSignificator();
    renderSignificatorState(box);
  }
  function rehydrateDomainGate(box){
    if(!box)return;
    syncSignificatorFromBoard(box);
    if(!significatorId)return;
    const hidden=box.querySelector('#crowleyExpectedDomain');
    if(hidden)hidden.value=expectedDomain||'';
    renderDomainFilter(box);
    const search=box.querySelector('#crowleyDomainSearch');
    const lock=box.querySelector('#crowleyLockDomain');
    const reveal=box.querySelector('#crowleyDomainReveal');
    const invocation=box.querySelector('#crowleyInvocationStep');
    const invoke=box.querySelector('#crowleyInvoke');
    const cut=box.querySelector('#crowleyCutStep');
    const results=box.querySelector('#crowleyDomainResults');
    const failure=box.querySelector('#crowleyFailureStep');
    if(domainLocked){
      if(search)search.disabled=true;
      box.querySelectorAll('[data-crowley-domain]').forEach(node=>node.disabled=true);
      results?.classList.add('is-locked');
      if(lock)lock.disabled=true;
      if(reveal)reveal.hidden=false;
      if(attemptFailed){
        if(invocation)invocation.hidden=true;
        if(invoke)invoke.disabled=true;
        if(cut)cut.hidden=true;
        if(failure)failure.hidden=false;
        const found=DOMAINS.find(item=>item.id===revealedDomain);
        const expected=DOMAINS.find(item=>item.id===expectedDomain);
        const foundNode=box.querySelector('#crowleyFoundPacket');
        const expectedNode=box.querySelector('#crowleyExpectedPacket');
        if(foundNode)foundNode.textContent=(found?.letter||revealedDomain)+(found?' · '+found.element:'');
        if(expectedNode)expectedNode.textContent=(expected?.letter||expectedDomain)+(expected?' · '+expected.element:'');

        box.querySelector('#crowleyDomainStatus').textContent='Found in '+(found?.letter||revealedDomain)+' packet. Expected '+(expected?.letter||expectedDomain)+'. This attempt is abandoned.';
      }else{
        if(failure)failure.hidden=true;
        if(operationDeck){
          if(invocation)invocation.hidden=true;
          if(invoke)invoke.disabled=true;
          if(cut)cut.hidden=phase!=='cut';
        }else{
          if(invocation)invocation.hidden=false;
          if(invoke)invoke.disabled=false;
          if(cut)cut.hidden=true;
        }
      }
    }else{
      if(search)search.disabled=false;
      box.querySelectorAll('[data-crowley-domain]').forEach(node=>node.disabled=false);
      results?.classList.remove('is-locked');
      if(lock)lock.disabled=false;
      if(reveal)reveal.hidden=true;
      if(invocation)invocation.hidden=false;
      if(invoke)invoke.disabled=false;
      if(cut)cut.hidden=true;
      if(failure)failure.hidden=true;
    }
    const actual=box.querySelector('#crowleyActualDomain');
    if(actual)actual.textContent=revealedDomain||'Awaiting cuts';
  }

  function ensureGuide(){
    const r=root(); if(!r) return;
    if(!active()){if(cutPresentation){cancelAnimationFrame(cutPresentation.raf);cutPresentation.surface?.remove();cutPresentation=null;}r.querySelector('#crowleyHarmonicGuide')?.remove();return;}
    const nativeDrawer=r.querySelector('.card-row-drawing-board');
    if(!nativeDrawer) return;
    installStyle();
    let box=document.getElementById('crowleyHarmonicGuide');
    if(!box){
      if(!restoreMethodSession()){phase='failed';terminalMessage='This earlier reading does not contain verifiable validation records. Conclude it and begin a fresh Opening; no unvalidated cards will be exposed.';operation=1;attemptFailed=false;completedOperations=[];activePacket=[];}
      box=document.createElement('section');box.id='crowleyHarmonicGuide';box.className='relphi-panel relphi-stack';box.hidden=true;
      box.innerHTML='<span class="eyebrow relphi-eyebrow">Crowley Divination Method</span><h3 class="relphi-heading">The Opening of the Key</h3><p class="crowley-method-intro">Relphi keeps the method in sequence and reveals only the part you need now.</p>'+domainGateMarkup()+'<div id="crowleyMethodStage"></div><div id="crowleyMechanics" class="relphi-stack" hidden><div class="crowley-controls"><div class="crowley-story-controls relphi-toolbar"><label class="relphi-field" hidden>Operation<select id="crowleyOperation" class="relphi-select">'+OPERATIONS.map(op=>'<option value="'+op.n+'">'+op.n+' · '+op.name+'</option>').join('')+'</select></label><label class="relphi-field" hidden>Current card<select id="crowleyAnchor" class="relphi-select"></select></label><label class="relphi-field">Direction<select id="crowleyDirection" class="relphi-select"><option value="1">Right / forward</option><option value="-1">Left / backward</option></select></label><label class="relphi-field" hidden>Card Counting<select id="crowleyCount" class="relphi-select">'+countOptions()+'</select></label><button id="crowleyStoryPrevious" class="relphi-button" type="button">‹ Previous</button><button id="crowleyAdvance" class="relphi-button" type="button">Next ›</button></div><div class="crowley-pair-controls relphi-toolbar"><button type="button" class="relphi-button" data-crowley-pair-step="-1" aria-label="Previous pair">‹</button><label class="relphi-field">Pair<select id="crowleyPair" class="relphi-select">'+Array.from({length:6},(_,i)=>'<option value="'+(i+1)+'">±'+(i+1)+'</option>').join('')+'</select></label><button type="button" class="relphi-button" data-crowley-pair-step="1" aria-label="Next pair">›</button><button id="crowleyRecordPair" class="relphi-button" type="button">Next ›</button></div></div><p id="crowleyOperationStatus"></p><p id="crowleyReadingProgress" aria-live="polite"></p><div id="crowleyOperationFocus"></div><fieldset class="relphi-fieldset"><legend>Accuracy Test</legend><p>After Card Counting and Card Pairing, confirm whether the main lines of the reading are correct.</p><div class="crowley-accuracy-choice"><label><input type="radio" name="crowleyAccuracy" value="correct"> The main lines are correct</label><label><input type="radio" name="crowleyAccuracy" value="incorrect"> The main lines are not correct</label></div><button id="crowleyMainLinesCorrect" class="relphi-button relphi-button--primary" type="button" disabled>Confirm selection</button><p id="crowleyAccuracyStatus" aria-live="polite"></p></fieldset></div><section id="crowleyCompletedOperations" hidden></section>';
      const workspace=r.querySelector('.card-row-workspace');
      if(workspace) workspace.parentNode.insertBefore(box,workspace); else nativeDrawer.insertAdjacentElement('beforebegin',box);
      bindOperationStages(box);
      box.querySelector('#crowleyOperationFocus').addEventListener('input',event=>{
        const field=event.target.closest('[data-crowley-note]');if(!field||phase!=='reading')return;
        const kind=field.dataset.crowleyNote,key=field.dataset.noteKey;
        if(kind==='story')storyNotes[key]=field.value;else if(kind==='pair')pairNotes[key]=field.value;else if(kind==='main')mainLines=field.value;
        persist();
      });
      const ledger=()=>window.RelphiTarotLedgerBridge;
      const chooseSignificator=card=>{
        if(phase!=='domain'||!card?.card_id||significatorId)return;
        rememberSignificator(card.card_id);persist();
        requestAnimationFrame(()=>{
          const live=document.getElementById('crowleyHarmonicGuide');if(!live)return;
          renderSignificatorState(live);
          live.querySelector('#crowleySignificatorResults').innerHTML='';
          live.querySelector('#crowleyDomainSearch')?.focus();
          live.querySelector('#crowleyDomainStep')?.scrollIntoView({block:'nearest'});
        });
      };
      box.querySelector('#crowleyDrawSignificator').addEventListener('click',()=>{
        if(phase!=='domain'||significatorId)return;
        const button=box.querySelector('#crowleyDrawSignificator');button.disabled=true;
        const bridge=ledger();
        const card=bridge?.drawOpeningSignificator?.('full');
        if(!card){button.disabled=false;return;}
        chooseSignificator(card);

      });
      box.querySelector('#crowleySignificatorSearch').addEventListener('input',e=>{
        const q=String(e.target.value||'').trim();
        const host=box.querySelector('#crowleySignificatorResults');
        if(q.length<2){host.innerHTML='';return;}
        const found=ledger()?.searchCards?.(q,8,'full')||[];
        host.innerHTML=found.map(card=>'<button class="relphi-button" type="button" data-crowley-significator="'+card.card_id+'">'+card.title+'</button>').join('');
      });
      box.querySelector('#crowleySignificatorResults').addEventListener('click',e=>{
        const button=e.target.closest?.('[data-crowley-significator]');if(phase!=='domain'||!button||significatorId)return;
        const id=button.dataset.crowleySignificator;
        if(!ledger()?.openingKeyCardReference?.(id))return;
        chooseSignificator({card_id:id});
      });
      box.querySelector('#crowleyChangeSignificator').addEventListener('click',()=>{
        if(phase!=='domain')return;
        rememberSignificator('');
        resetAttemptControls(box);persist();
        renderSignificatorState(box);
        box.querySelector('#crowleySignificatorResults').innerHTML='';
        const search=box.querySelector('#crowleySignificatorSearch');if(search){search.value='';search.focus();}
        box.querySelector('#crowleyDomainStatus').textContent='Choose a new Significator. It will remain selected until you change it.';
      });
            box.querySelector('#crowleyDomainSearch').addEventListener('input',()=>renderDomainFilter(box));
      box.querySelector('#crowleyDomainResults').addEventListener('click',event=>{
        const card=event.target.closest?.('[data-crowley-domain]');if(phase!=='domain'||!card||domainLocked)return;
        expectedDomain=card.dataset.crowleyDomain||'';persist();
        const hidden=box.querySelector('#crowleyExpectedDomain');if(hidden)hidden.value=expectedDomain;
        renderDomainFilter(box);
      });
      box.querySelector('#crowleyLockDomain').addEventListener('click',()=>{
        if(phase!=='domain')return;
        const sel=box.querySelector('#crowleyExpectedDomain'); expectedDomain=expectedDomain||sel?.value||'';
        if(!expectedDomain){box.querySelector('#crowleyDomainStatus').textContent='Choose the question domain before committing.';return;}
        if(!significatorId){box.querySelector('#crowleyDomainStatus').textContent='Choose the Significator first.';return;}
        domainLocked=true;phase='invocation';persist();renderSignificatorState(box);renderDomainFilter(box);
        const search=box.querySelector('#crowleyDomainSearch');if(search)search.disabled=true;
        box.querySelectorAll('[data-crowley-domain]').forEach(node=>node.disabled=true);
        box.querySelector('#crowleyDomainResults')?.classList.add('is-locked');
        box.querySelector('#crowleyLockDomain').disabled=true;
        box.querySelector('#crowleyDomainStatus').textContent='Domain committed. Resolve the four packets, then reveal which contains the Significator.';
        box.querySelector('#crowleyDomainReveal').hidden=false;
        box.querySelector('#crowleyActualDomain').textContent='Awaiting cuts';
      });
      box.querySelector('#crowleyInvoke').addEventListener('click',()=>{
        if(phase!=='invocation'||!domainLocked||!significatorId||operationDeck)return;
        const prepared=ledger()?.openingKeyDeck?.(significatorId);
        if(prepared?.deck?.length!==78){box.querySelector('#crowleyDomainStatus').textContent='Could not prepare the full 78-card deck.';return;}
        operationDeck=prepared.deck.slice();phase='cut';persist();
        box.querySelector('#crowleyInvoke').disabled=true;
        box.querySelector('#crowleyInvocationStep').hidden=true;
        box.querySelector('#crowleyCutStep').hidden=false;
        box.querySelector('#crowleyDomainStatus').textContent='Deck shuffled once and locked. Make the querent cut; no further shuffle is permitted in Operation I.';
      });
      bindCutControls(box);
      box.querySelector('#crowleyMakeCut').addEventListener('click',()=>{
        if(phase!=='cut'||!operationDeck)return;
        const result=operationStackResult||ledger()?.openingKeyFirstPackets?.(operationDeck,cutPosition,significatorId);
        if(!result?.packet){box.querySelector('#crowleyDomainStatus').textContent='The cut did not form four nonempty packets.';return;}
        operationStackResult=result;phase='domain-test';persist();playCutPresentation(box,1,cutPosition,result);
      });
      box.querySelectorAll('input[name="crowleyAccuracy"]').forEach(input=>input.addEventListener('change',()=>{
        updateReadingControls(box);
        box.querySelector('#crowleyAccuracyStatus').textContent=input.value==='correct'?'Confirm to advance to the next operation.':'Confirm to abandon this reading.';
      }));
      box.querySelector('#crowleyMainLinesCorrect').addEventListener('click',()=>{
        if(phase!=='reading'||narrativeStage()!=='review'||!storyComplete()||pairSteps.length<pairCount())return;
        const selected=box.querySelector('input[name="crowleyAccuracy"]:checked');
        if(!selected)return;
        const verdict=selected.value;
        box.querySelectorAll('input[name="crowleyAccuracy"]').forEach(input=>input.checked=false);
        box.querySelector('#crowleyMainLinesCorrect').disabled=true;
        box.querySelector('#crowleyAccuracyStatus').textContent='';
        if(verdict==='correct')completeOperation(box);
        else if(verdict==='incorrect')abandonOperation(box,'The main lines of the reading do not correspond. The divination is abandoned.');
      });
      box.querySelector('#crowleyDirection').addEventListener('change',e=>{if(phase!=='reading')return;countDirection=Number(e.target.value)<0?-1:1;persist();mark();});
      box.querySelector('#crowleyPair').addEventListener('change',e=>{if(phase!=='reading')return;pairRadius=Number(e.target.value)||1;persist();updateReadingControls(box);mark();});
      box.querySelectorAll('[data-crowley-pair-step]').forEach(button=>button.addEventListener('click',()=>{
        if(phase!=='reading')return;
        pairRadius=Math.max(1,Math.min(pairCount(),pairRadius+Number(button.dataset.crowleyPairStep)));
        box.querySelector('#crowleyPair').value=String(pairRadius);persist();updateReadingControls(box);mark();
      }));
      box.querySelector('#crowleyStoryPrevious').addEventListener('click',()=>{
        if(phase!=='reading'||!storySteps.length)return;
        storyCursor=storyCursor<0?storySteps.length-1:Math.max(0,storyCursor-1);persist();updateReadingControls(box);mark();
      });
      box.querySelector('#crowleyOperationFocus').addEventListener('click',event=>{
        const button=event.target.closest('[data-crowley-stage]');if(!button||button.disabled||phase!=='reading')return;
        reviewStage=button.dataset.crowleyStage;if(reviewStage==='story')storyCursor=storySteps.length?storySteps.length-1:-1;persist();updateReadingControls(box);mark();
      });
      box.querySelector('#crowleyAdvance').addEventListener('click',()=>{
        if(phase!=='reading')return;
        if(storyCursor>=0){
          if(storyCursor<storySteps.length-1)storyCursor++;
          else if(storyComplete()){reviewStage=pairSteps.length>=pairCount()?'review':'pairs';storyCursor=-1;}
          else storyCursor=-1;
          persist();updateReadingControls(box);mark();return;
        }
        if(storyComplete()){reviewStage=pairSteps.length>=pairCount()?'review':'pairs';persist();updateReadingControls(box);mark();return;}
        const target=targetIndex();if(target<0)return;
        storySteps.push({from:activePacket[anchor],to:activePacket[target],count:countValue,direction:countDirection});
        anchor=target;box.querySelector('#crowleyAnchor').value=String(anchor);syncCurrentCardCount(box);
        if(storyComplete()){storyCursor=storySteps.length-1;reviewStage='story';}
        persist();updateReadingControls(box);mark();
      });
      box.querySelector('#crowleyRecordPair').addEventListener('click',()=>{
        if(phase!=='reading')return;
        if(pairSteps.some(step=>step.radius===pairRadius)){
          if(pairRadius<pairCount())pairRadius++;
          else if(pairSteps.length>=pairCount())reviewStage='review';
          else pairRadius=Array.from({length:pairCount()},(_,i)=>i+1).find(radius=>!pairSteps.some(step=>step.radius===radius));
          box.querySelector('#crowleyPair').value=String(pairRadius);persist();updateReadingControls(box);mark();return;
        }
        const [left,right]=pairIndices();if(left===undefined)return;
        pairSteps.push({radius:pairRadius,left:activePacket[left],right:activePacket[right]});
        const next=Array.from({length:pairCount()},(_,i)=>i+1).find(radius=>!pairSteps.some(step=>step.radius===radius));
        if(next){pairRadius=next;box.querySelector('#crowleyPair').value=String(next);}else{reviewStage='pairs';}
        persist();updateReadingControls(box);mark();
      });
      renderPhase(box);
    }
    box.hidden=!window.RelphiDrawingBoardFlow?.canDraw?.();
    if(!box.hidden){if(phase==='reading')updateReadingControls(box);mark();}
  }
  function resetOpeningAttempt(box,retainSelections=false){
    const domain=retainSelections?expectedDomain:'';
    operation=1;anchor=0;significatorAnchor=0;countDirection=1;countValue=3;pairRadius=1;activePacket=[];
    stageStep='choose';fieldLabel='';fieldIndex=-1;storySteps=[];pairSteps=[];storyNotes={};pairNotes={};mainLines='';reviewStage='';storyCursor=-1;completedOperations=[];operationDeckState=null;operationStackResult=null;expectedStackIndex=-1;secondStackIndex=-1;
    resetAttemptControls(box);
    if(retainSelections){expectedDomain=domain;domainLocked=true;phase='invocation';}
    persist();ledgerBridge()?.hideOpeningSignificator?.();
  }
  function restartAttempt(box){
    if(phase!=='failed'||!significatorId||!domainLocked||!DOMAINS.some(d=>d.id===expectedDomain))return false;
    resetOpeningAttempt(box,true);
    renderPhase(box);
    box.querySelector('#crowleyDomainStatus').textContent='New attempt. Significator and domain retained. Perform the invocation before shuffling and making a fresh cut.';
    box.querySelector('#crowleyInvocationStep')?.scrollIntoView({block:'nearest'});
    return true;
  }
  function start(){
    if(!active())return false;
    rememberSignificator('');
    resetOpeningAttempt(null);
    ensureGuide();
    const box=document.getElementById('crowleyHarmonicGuide');
    if(!box)return false;
    resetAttemptControls(box);persist();renderPhase(box);box.hidden=false;
    box.querySelector('#crowleyDomainStatus').textContent=significatorId
      ? 'Significator retained. Commit to the question domain for this fresh Operation I attempt.'
      : 'Begin with Operation I: choose a Significator, then commit to the question domain.';
    box.scrollIntoView({block:'nearest'});
    return true;
  }
  window.RelphiCrowleyHarmonicBridge=Object.freeze({start,forgetSelections:()=>rememberSignificator(''),refresh:ensureGuide,getInterpretationContext:()=>interpretationContext(),getReadingReference:()=>({html:readingReferenceMarkup(),sky:window.RelphiSkyConnector?.context?.()||null})});
  window.addEventListener('relphi:sky-context-change',()=>{if(active())mark();});
  document.addEventListener('relphi:drawing-board-rendered',()=>setTimeout(ensureGuide,0));
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',ensureGuide,{once:true}); else ensureGuide();
})();