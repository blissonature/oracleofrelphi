// Sky Chart interaction controller v6: ownership-aware wheel focus plus filter-reactive locked isolation.
// A locked wheel selection is recomputed whenever relationship eligibility changes, so stale endpoints cannot remain illuminated.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname))return;
  if(window.__relphiSkyFoundationInteractionsV6)return;
  window.__relphiSkyFoundationInteractionsV2=true;
  window.__relphiSkyFoundationInteractionsV3=true;
  window.__relphiSkyFoundationInteractionsV4=true;
  window.__relphiSkyFoundationInteractionsV5=true;
  window.__relphiSkyFoundationInteractionsV6=true;

  const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
  const SIGNS=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
  const SIGN_NAMES=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const ORDER=['sun','moon','asc','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','north-node','south-node','chiron','lilith','part-of-fortune','vertex','anti-vertex','mc','ic','dsc'];
  const HARMONIC=window.RelphiHarmonicOrb;
  const ASPECTS=HARMONIC?.aspects||[];
  const ALIASES={rising:'asc',ascendant:'asc',asc:'asc',ac:'asc',descendant:'dsc',dsc:'dsc',dc:'dsc',midheaven:'mc',mc:'mc','imum coeli':'ic',imumcoeli:'ic',ic:'ic',vertex:'vertex',vx:'vertex','anti vertex':'anti-vertex','anti-vertex':'anti-vertex',antivertex:'anti-vertex',avx:'anti-vertex','north node':'north-node',node:'north-node','true node':'north-node','mean node':'north-node','south node':'south-node',chiron:'chiron',lilith:'lilith','black moon lilith':'lilith',fortune:'part-of-fortune','part of fortune':'part-of-fortune',pof:'part-of-fortune'};

  let lockedState=null,hoverState=null,rowLockedState=null,rowHoverState=null,selectionOrigin=null,refreshQueued=false,selectionClearObserver=null,renderedRelationshipSignature=null,wheelOnlyExternal=false;
  let current={listA:[],listB:[],relations:[],cuspsA:[],cuspsB:[]};
  const ASCENDANT_NOTE_KEY='relphiSkyCoreAscendantNoteDismissedV1';
  let ascendantNoteDismissed=false;
  try{ascendantNoteDismissed=localStorage.getItem(ASCENDANT_NOTE_KEY)==='true'}catch(_){}

  const norm=value=>((Number(value)%360)+360)%360;
  const separation=(a,b)=>Math.abs(((a-b+180)%360+360)%360-180);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
  function read(key){try{return JSON.parse(window.RelphiSkyStartupMode.read(key)||'null')}catch(_){return null}}
  function source(payload){
    if(!payload||typeof payload!=='object')return[];
    const known=[payload.placements,payload.positions,payload.points,payload.bodies].find(value=>value&&typeof value==='object'),value=known||payload;
    if(Array.isArray(value))return value.map((item,index)=>[String(item?.name||item?.label||item?.id||index),item]);
    return Object.entries(value).filter(([key,item])=>item&&typeof item==='object'&&!Array.isArray(item)&&!/^(calcProfile|metadata|profile|location|notes|houseCusps|cusps|houses)$/i.test(key)&&(Number.isFinite(Number(item.longitude))||item.sign||item.zodiac));
  }
  function longitude(item){return window.RelphiSkyCoordinatePrecision.longitude(item)}
  function canonical(key,item){
    const registry=window.RelphiGlyphRegistry;if(!registry)return null;
    for(const candidate of [item?.glyphId,item?.id,item?.name,item?.label,item?.body,item?.planet,item?.point,key]){
      if(candidate==null)continue;const raw=String(candidate).trim(),entry=registry.resolve(ALIASES[raw.toLowerCase()]||raw)||registry.get(ALIASES[raw.toLowerCase()]||raw);if(entry)return entry;
    }
    return null;
  }
  function records(payload){
    return source(payload).map(([key,item])=>{const entry=canonical(key,item),value=longitude(item);return{key,item,entry,id:entry?.id||'',value}}).filter(record=>record.entry&&Number.isFinite(record.value)).sort((a,b)=>{const ai=ORDER.indexOf(a.id),bi=ORDER.indexOf(b.id);return(ai<0?999:ai)-(bi<0?999:bi)||a.value-b.value});
  }
  function profile(payload){return payload?.calcProfile&&typeof payload.calcProfile==='object'?payload.calcProfile:{}}
  function ascendant(payload,list){const record=list.find(item=>item.id==='asc');if(record)return record.value;const value=Number(profile(payload).ascendant??payload?.ascendant??payload?.asc);return Number.isFinite(value)?norm(value):0}
  function cusps(payload,list){
    const p=profile(payload);for(const raw of [p.houseCusps,p.cusps,payload?.houseCusps,payload?.cusps,payload?.houses]){if(!raw)continue;const values=(Array.isArray(raw)?raw:Object.values(raw)).map(item=>typeof item==='object'?Number(item.longitude??item.value??item.cusp):Number(item)).slice(0,12);if(values.length===12&&values.every(Number.isFinite))return values.map(norm)}
    const asc=ascendant(payload,list),system=String(p.houseSystem||payload?.houseSystem||'whole-sign').toLowerCase(),start=system.includes('whole')?Math.floor(asc/30)*30:asc;return Array.from({length:12},(_,index)=>norm(start+index*30));
  }
  function houseFor(value,houseCusps){for(let index=0;index<12;index++){const start=houseCusps[index],span=norm(houseCusps[(index+1)%12]-start)||30;if(norm(value-start)<span)return index+1}return 12}
  function prepare(payload,slot){const list=records(payload),timeUnknown=profile(payload).timeUnknown===true,houseCusps=timeUnknown?[]:cusps(payload,list);list.forEach(record=>{record.sky=slot;record.sign=Math.floor(record.value/30);record.house=timeUnknown?null:houseFor(record.value,houseCusps)});return{list,houseCusps,timeUnknown}}
  function relationships(listA,listB){
    const result=[],windowValue=HARMONIC?.windowFromControl?.()??10;
    listA.forEach(left=>listB.forEach(right=>{
      const distance=separation(left.value,right.value);
      ASPECTS.forEach(aspect=>{const relation=HARMONIC?.candidate?.(left,right,aspect,distance,windowValue);if(relation)result.push(relation)})
    }));
    return result.sort((a,b)=>a.phaseError-b.phaseError||a.harmonicOrder-b.harmonicOrder||a.orb-b.orb);
  }
  function learnAsc(){return window.RelphiSkyStartupMode.readLearnAscendant()}
  function learnHouse(index){return window.RelphiSkyStartupMode.readLearnHouse(index*30+15)}
  function learnCusps(){return window.RelphiSkyStartupMode.readLearnGeometry().cusps}
  function learnSignContext(index){
    if(!Number.isInteger(index)||index<0||index>11)return null;
    const name=SIGN_NAMES[index],house=learnHouse(index),source=window.RELPHI_RISING_SIGN_HOUSE_OFFSET_EFFECTS;
    const entry=source?.entries?.find(item=>item.sign===name&&Number(item.houseNumber)===house);
    const ingredients=source?.signIngredients?.[name];if(!entry||!ingredients)return null;
    const tarot=(window.RELPHI_TAROT_CARDS||[]).find(item=>item.arcana==='Major'&&String(item.astrology?.sign||'').split(',').map(x=>x.trim()).includes(name));
    return {index,name,house,ruler:ingredients.ruler,modality:ingredients.modality,element:ingredients.element,polarity:['fire','air'].includes(ingredients.element)?'masculine':'feminine',structure:ingredients.structure||ingredients.modality+' '+ingredients.element,field:entry.ingredients.houseField,description:entry.description,card:tarot?{id:tarot.card_id,title:tarot.name,image:'assets/tarot/rws-export/'+tarot.card_id+'.webp'}:null};
  }
  function learnSignForState(state){
    if(!state)return null;
    if(state.kind==='sign')return Number(state.value);
    if(state.kind==='house'){const index=SIGN_NAMES.findIndex((_,i)=>learnHouse(i)===Number(state.value));return index<0?null:index}
    if(state.kind==='aspect'){const rel=current.relations.find(r=>r.learn&&('A:'+r.left.id+'|'+r.aspect.id+'|B:'+r.right.id)===state.value);if(rel)return [rel.left.sign,rel.right.sign].includes(state.learnAnchor)?state.learnAnchor:rel.left.sign}
    return null;
  }
  function learnPairContext(left,right){
    const a=learnSignContext(left),b=learnSignContext(right);if(!a||!b)return null;
    const selected=learnSignForState(lockedState),first=selected===right?b:a,second=first===a?b:a;
    const planet=c=>['Sun','Moon'].includes(c.ruler)?'the '+c.ruler:c.ruler;
    const field=c=>c.house===12?'hidden things':c.house===9?'belief, travel, study, and law':c.field;
    const sentence="While "+planet(first)+"'s affairs of "+first.structure+" concern "+field(first)+", "+planet(second)+" in "+second.structure+" has jurisdiction over "+field(second)+".";
    return {left:a,right:b,sentence,modality:a.modality===b.modality?'Same':'Different',polarity:a.polarity===b.polarity?'Same':'Different',element:a.element===b.element?'Same':'Different',adjacent:[1,11].includes(Math.abs(left-right))?'Yes':'No'};
  }
  function learnCoordinateMarkup(kind,label){
    const startup=window.RelphiSkyStartupMode,latitude=kind==='latitude',min=latitude?-startup.learnLatitudeLimit:0,max=latitude?startup.learnLatitudeLimit:360-startup.learnPrecision,step=startup.learnPrecision;
    const id='sky-learn-'+kind,slider=latitude?'data-learn-latitude':'data-learn-angle-slider="'+kind+'"',output=latitude?'data-learn-latitude-value':'data-learn-degree="'+kind+'"';
    const name=latitude?'Latitude (signed decimal degrees)':label+' longitude (decimal degrees)';
    const arrow=(direction,path)=>'<button type="button" class="sky-harmonic-step-button" data-learn-step="'+kind+'" data-direction="'+direction+'" aria-label="'+(direction>0?'Increase ':'Decrease ')+label+' by '+step+' degrees"><svg viewBox="0 0 10 7" aria-hidden="true"><path d="'+path+'" fill="currentColor"/></svg></button>';
    return '<div class="sky-learn-coordinate"><div class="sky-learn-coordinate-heading"><div><label for="'+id+'">'+label+'</label><output '+output+'></output></div><span class="sky-harmonic-stepper"><input id="'+id+'" data-learn-number="'+kind+'" type="text" inputmode="decimal" role="spinbutton" aria-label="'+name+'" aria-valuemin="'+min+'" aria-valuemax="'+max+'" title="'+name+'">'+arrow(1,'M0 7 5 0 10 7Z')+arrow(-1,'M0 0 5 7 10 0Z')+'</span></div><input '+slider+' aria-label="'+(latitude?'Latitude':label+' longitude')+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"></div>';
  }
  function syncLearnLab(core,forceField=null){
    const startup=window.RelphiSkyStartupMode,model=startup.readLearnGeometry(),lab=document.querySelector('[data-core-house-geometry]');if(!lab)return;
    lab.querySelector('[data-learn-system]').value=model.system;
    lab.querySelector('[data-learn-relationship-mode]').value=startup.readLearnRelationshipMode();
    for(const kind of ['ascendant','midheaven','latitude']){
      const latitude=kind==='latitude',value=latitude?model.latitude:((Math.round(model[kind]*100)%36000+36000)%36000)/100;
      const slider=lab.querySelector(latitude?'[data-learn-latitude]':'[data-learn-angle-slider="'+kind+'"]'),field=lab.querySelector('[data-learn-number="'+kind+'"]');
      // Native range owns its drag. Do not reset its value on every geometry projection.
      if(Number(slider.value)!==value)slider.value=String(value);
      if(document.activeElement!==field||forceField===field)field.value=value.toFixed(2);
      field.setAttribute('aria-valuenow',value.toFixed(2));
      const sign=Math.floor(value/30)%12,degree=value%30;
      const description=latitude?Math.abs(value).toFixed(2)+'°'+(value<0?' S':value>0?' N':''):SIGN_NAMES[sign]+' '+degree.toFixed(2)+'°';
      lab.querySelector(latitude?'[data-learn-latitude-value]':'[data-learn-degree="'+kind+'"]').textContent=description;
      field.setAttribute('aria-valuetext',description);
    }
    const error=lab.querySelector('[data-learn-error]');error.textContent=startup.readLearnError();error.hidden=!error.textContent;
  }
  function setLearnCoordinate(kind,value){
    return window.RelphiSkyStartupMode.setLearnGeometry(kind==='latitude'?{latitude:value}:{angle:kind,longitude:value});
  }
  function commitLearnNumber(core,field){
    const kind=field.dataset.learnNumber,startup=window.RelphiSkyStartupMode,raw=field.value.trim(),value=Number(raw),limit=startup.learnLatitudeLimit;
    const valid=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)&&Number.isFinite(value)&&(kind==='latitude'?Math.abs(value)<=limit:value>=0&&value<=360);
    if(valid)setLearnCoordinate(kind,kind==='latitude'?Number(value.toFixed(2)):Number(value.toFixed(2))%360);
    syncLearnLab(core,field);
    if(!valid){const error=core.querySelector('[data-learn-error]');error.textContent=kind==='latitude'?'Enter a signed latitude from −'+limit+'° to '+limit+'°.':'Enter a longitude from 0° to 360°.';error.hidden=false}
  }
  function stepLearnNumber(core,kind,direction){
    const startup=window.RelphiSkyStartupMode,model=startup.readLearnGeometry(),step=startup.learnPrecision,limit=startup.learnLatitudeLimit,field=core.querySelector('[data-learn-number="'+kind+'"]');
    const next=(Math.round(model[kind]/step)+direction)*step;
    setLearnCoordinate(kind,kind==='latitude'?Math.max(-limit,Math.min(limit,Number(next.toFixed(2)))):Number(((next%360+360)%360).toFixed(2))%360);
    syncLearnLab(core,field);
  }
  function renderLearnQualities(row,ctx,shared){
    const ruler=document.createElement('strong'),traits=document.createElement('span');
    ruler.className='sky-core-ruler-name';
    ruler.append(shared.glyphHost(ctx.ruler,'sky-core-ruler-mark'),ctx.ruler);
    traits.className='sky-core-traits';
    const polarity=ctx.polarity==='masculine'?'yang':'yin';
    for(const id of [ctx.modality,ctx.element,polarity]){
      const label=window.RelphiGlyphRegistry.get(id).name;
      const trait=document.createElement('span');
      trait.title=id===polarity?label+' ('+ctx.polarity+')':label;
      trait.setAttribute('role','img');
      trait.setAttribute('aria-label',trait.title);
      const glyph=shared.glyphHost(id,'sky-core-trait-mark');
      glyph.dataset.inscribed='true';
      trait.append(glyph);
      traits.append(trait);
    }
    row.replaceChildren(ruler,traits);
    shared.hydrateHouseGlyphs(row);
  }
  function updateLearnCore(state){
    const mount=document.getElementById('skyFoundationWheelMount');if(!mount)return;
    let core=document.getElementById('skyFoundationLearnCore');
    const active=window.RelphiSkyStartupMode?.readMode?.()==='learn';
    if(!active)return;
    if(!core){
      core=document.createElement('section');core.id='skyFoundationLearnCore';core.className='sky-foundation-panel';core.setAttribute('aria-label','Sky Card');
      core.innerHTML='<header class="sky-core-heading sky-foundation-heading"><span class="sky-foundation-slot" style="--slot-color:#c9211e">Sky Card</span><button type="button" class="sky-card-hits-structure-tab sky-core-sound" data-core-sound aria-label="Sky Card sound" aria-pressed="false" title="Enable geometry-derived tones">Enable sound</button></header><section data-core-where hidden><section data-core-house-geometry aria-label="House geometry lab"><label class="sky-learn-system">House system<select data-learn-system aria-label="House system"></select></label><label>Aspects<select data-learn-relationship-mode aria-label="Learn relationship mode"><option value="signs">By sign</option><option value="angles">By angle</option></select></label>'+learnCoordinateMarkup('ascendant','Ascendant')+learnCoordinateMarkup('midheaven','m.c.')+learnCoordinateMarkup('latitude','Latitude')+'<p data-learn-error role="status" hidden></p></section><div data-core-invitation><nav class="sky-sky-mode-selector" aria-label="Explore Sky Chart"><button type="button" data-core-explore><span>Want to explore a real moment?</span><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><use href="'+location.href.split('#')[0]+'#relphi-chevron-right"></use></svg></button></nav></div></section><div class="sky-card-hits-structure-tabs sky-core-tabs" role="tablist" aria-label="Sky Card views"><button type="button" class="sky-card-hits-structure-tab" data-core-tab="where" role="tab" aria-selected="false">Where &amp; When</button><button type="button" class="sky-card-hits-structure-tab" data-core-tab="zodiac" role="tab" aria-selected="true">Zodiac</button><button type="button" class="sky-card-hits-structure-tab" data-core-tab="rulers" role="tab" aria-selected="false">Rulers</button><button type="button" class="sky-card-hits-structure-tab" data-core-tab="vocab" role="tab" aria-selected="false">Vocab</button></div><div class="sky-placement-vocab-tabs sky-core-zodiac-tabs" role="tablist" aria-label="Zodiac views"><button type="button" class="sky-placement-vocab-tab is-active" data-core-tab="houses" role="tab" aria-selected="true">Houses</button><button type="button" class="sky-placement-vocab-tab" data-core-tab="signs" role="tab" aria-selected="false">Signs</button></div><div data-core-structure class="sky-card-hits-structure"></div><div data-core-content hidden><div class="sky-learn-core-identity"><a data-core-card><img alt=""><span></span></a><div><h3 data-core-title></h3><p data-core-qualities></p><p data-core-description></p></div></div></div>';
      core.querySelector('.sky-core-tabs').after(core.querySelector('[data-core-where]'));
      const lab=core.querySelector('[data-core-house-geometry]'),system=lab.querySelector('[data-learn-system]');
      for(const [value,label] of Object.entries(window.RelphiHouseSystems.systems)){const option=document.createElement('option');option.value=value;option.textContent=label;system.appendChild(option)}
      lab.addEventListener('input',event=>{
        const target=event.target,startup=window.RelphiSkyStartupMode;
        if(target.matches('[data-learn-relationship-mode]'))startup.setLearnRelationshipMode(target.value);
        else if(target.matches('[data-learn-system]'))startup.setLearnGeometry({system:target.value});
        else if(target.matches('[data-learn-angle-slider]'))startup.setLearnGeometry({angle:target.dataset.learnAngleSlider,longitude:Number(target.value)});
        else if(target.matches('[data-learn-latitude]'))startup.setLearnGeometry({latitude:Number(target.value)});
        else return;
        syncLearnLab(core);
      });
      lab.addEventListener('change',event=>{if(event.target.matches('[data-learn-number]'))commitLearnNumber(core,event.target)});
      lab.addEventListener('keydown',event=>{
        const field=event.target;if(!field.matches('[data-learn-number]'))return;
        if(event.key==='Enter'){event.preventDefault();commitLearnNumber(core,field);field.blur()}
        else if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();commitLearnNumber(core,field);stepLearnNumber(core,field.dataset.learnNumber,event.key==='ArrowUp'?1:-1)}
      });
      lab.addEventListener('click',event=>{const button=event.target.closest('[data-learn-step]');if(button)stepLearnNumber(core,button.dataset.learnStep,Number(button.dataset.direction))});
      document.getElementById('skyFoundationRoot').insertBefore(core,mount.parentElement);
    }
    const explore=core.querySelector('[data-core-explore]');
    if(explore&&!explore.onclick)explore.onclick=()=>{window.RelphiSkyCardShell?.ensure('A',window.RelphiSkyStartupMode?.read?.('A'));window.RelphiSkyCardShell?.openDrawer('A','where');window.RelphiSkyWhereWhen?.editSaved?.('A')};
    let ascendantControl = core.querySelector('.sky-learn-ascendant');
    if (!ascendantControl) {
      ascendantControl = document.createElement('div');
      ascendantControl.className = 'sky-learn-ascendant';
      ascendantControl.classList.add('sky-foundation-ledger');
      ascendantControl.setAttribute('role','group');ascendantControl.setAttribute('aria-label','Chart Angles');
      const ascendant=window.RelphiSkyPlacementRow.create({id:'asc',name:'Ascendant',house:1,tag:'button'});
      const descendant=window.RelphiSkyPlacementRow.create({id:'dsc',name:'Descendant',house:7});
      descendant.row.classList.add('sky-learn-descendant');
      const picker=window.RelphiSkyZodiacFilter.createAscendantPicker(ascendant.row,ascendant.coordinate);
      ascendantControl.syncAscendant=()=>{
        picker.sync();
        const sign=(learnAsc()+6)%12;
        if(descendant.row.dataset.sign!==String(sign)){
          descendant.coordinate.replaceChildren(window.RelphiSkyZodiacFilter.signPresentation(sign));
          descendant.row.dataset.sign=String(sign);
        }
      };
      const step=direction=>{
        const button=document.createElement('button');button.type='button';
        button.className='sky-learn-ascendant-step';button.dataset.ascendantStep=String(direction);
        button.innerHTML='<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><use href="'+location.href.split('#')[0]+'#relphi-chevron-'+(direction<0?'left':'right')+'"></use></svg>';
        const name=direction<0?'Previous rising sign':'Next rising sign';
        button.setAttribute('aria-label',name);button.title=name;
        button.addEventListener('click',()=>{
          const startup=window.RelphiSkyStartupMode;
          const next=(startup.readLearnAscendant()+direction+12)%12;
          startup.setLearnAscendant(next);ascendantControl.syncAscendant();
        });
        return button;
      };
      ascendantControl.append(step(-1),picker.trigger,step(1),descendant.row);
      core.querySelector('[data-core-where]').prepend(ascendantControl);
    }
    ascendantControl.syncAscendant();syncLearnLab(core);
    const tab=core.dataset.coreActiveTab||'houses',asc=learnAsc(),index=learnSignForState(state),ctx=Number.isInteger(index)?learnSignContext(index):null,ruler=state?.kind==='ruler'?state.value:tab==='rulers'?(ctx?.ruler||''):'';
    const structure=core.querySelector('[data-core-structure]'),structureKey=[tab,asc,ruler,tab==='rulers'?index:'',...learnCusps()].join('|');
    const detail=core.querySelector('[data-core-content]');
    core.querySelector('[data-core-where]').hidden=tab!=='where';
    structure.hidden=tab==='where';
    const zodiac=tab==='houses'||tab==='signs';
    core.querySelector('.sky-core-zodiac-tabs').hidden=!zodiac;
    core.querySelectorAll('button[data-core-tab]').forEach(button=>{const active=button.dataset.coreTab==='zodiac'?zodiac:button.dataset.coreTab===tab;button.setAttribute('aria-selected',String(active));if(button.closest('.sky-core-zodiac-tabs'))button.classList.toggle('is-active',active)});
    if(tab==='where'){detail.hidden=true;return}
    if(structure.dataset.structureKey!==structureKey){
      if(structure.contains(detail))structure.after(detail);
      structure.dataset.structureKey=structureKey;
      if(tab==='vocab')window.RelphiSkyVocab?.renderTemplate?.(structure,asc);
      else window.RelphiSkyCardHitsStructure?.renderTemplate?.(structure,asc,ruler,tab,index);
    }
    if(tab==='rulers'||tab==='vocab'){detail.hidden=true;return}
    structure.querySelectorAll('[data-core-select-sign]').forEach(tile=>{const selected=Number(tile.dataset.coreSelectSign)===index;tile.classList.toggle('is-selected',selected);tile.setAttribute('aria-pressed',String(selected))});
    const selectedTile=(tab==='houses'||tab==='signs')&&ctx?structure.querySelector('[data-core-select-sign="'+index+'"]'):null;
    if(selectedTile){
      if(detail.parentElement!==selectedTile.parentElement)selectedTile.after(detail);
    }else if(structure.contains(detail))structure.after(detail);
    structure.querySelectorAll('[data-core-select-sign]').forEach(tile=>tile.setAttribute('aria-expanded',String(tile===selectedTile)));
    detail.hidden=!ctx;
    const title=core.querySelector('[data-core-title]');title.hidden=!!selectedTile;if(selectedTile)title.replaceChildren();
    if(!ctx){delete core.dataset.coreSign;delete core.dataset.coreHouse;return}
    if(core.dataset.coreSign===String(index)&&core.dataset.coreHouse===String(ctx.house)&&(selectedTile||title.childElementCount))return;
    core.dataset.coreSign=String(index);core.dataset.coreHouse=String(ctx.house);
    const shared=window.RelphiSkyCardHitsStructure;
    if(!selectedTile){title.innerHTML=(shared?.glyphHost(SIGN_NAMES[index].toLowerCase()).outerHTML||'')+' '+ctx.name+' in House '+(shared?.houseMedallionMarkup(ctx.house)||ctx.house);shared?.hydrateHouseGlyphs(title);shared?.hydrateHouseMedallions(title)}
    renderLearnQualities(core.querySelector('[data-core-qualities]'),ctx,shared);
    core.querySelector('[data-core-description]').textContent=ctx.description;
    const link=core.querySelector('[data-core-card]');link.hidden=!ctx.card;
    if(ctx.card){link.dataset.inlineLedger=ctx.card.id;link.href='tarot.html?card='+encodeURIComponent(ctx.card.id);link.querySelector('img').src=ctx.card.image;link.querySelector('img').alt=ctx.card.title;link.querySelector('span').textContent=ctx.card.title}
  }
  function templateRelationships(){
    if(window.RelphiSkyStartupMode.readLearnRelationshipMode()==='angles')return window.RelphiSkyStartupMode.readLearnAngleRelationships();
    const aspectsByStep=['','semi-sextile','sextile','square','trine','quincunx','opposition'];
    const aspectById=new Map(ASPECTS.map(aspect=>[aspect.id,aspect]));
    const registry=window.RelphiGlyphRegistry;
    const signs=SIGN_NAMES.map((name,index)=>{
      const entry=registry?.resolve?.(name)||registry?.get?.(name.toLowerCase())||{id:name.toLowerCase(),name};
      return{id:name.toLowerCase(),entry:{...entry,name},value:index*30+15,sign:index,sky:'A',house:learnHouse(index)};
    });
    const relations=[];
    for(let i=0;i<12;i++)for(let j=i+1;j<12;j++){
      const steps=Math.min(j-i,12-(j-i)),aspect=aspectById.get(aspectsByStep[steps]);
      if(!aspect)continue;
      const left=signs[i],right={...signs[j],sky:'B'};
      const angle=steps*30;
      const harmonicOrder=aspect.harmonic||12;
      relations.push({left,right,aspect,distance:angle,orb:0,bySignOnly:true,learn:true,
        harmonicOrder,harmonicNumerator:1,phaseError:0,signedPhaseError:0,
        masterWindow:12,windowFraction:0,coherence:1,coherencePercent:100});
    }
    return relations;
  }
  function relationshipSignature(relations){
    return relations.map(relation=>[
      relation.left.id,relation.aspect.id,relation.right.id,relation.orb.toFixed(6),
      relation.harmonicOrder,relation.harmonicNumerator,relation.phaseError.toFixed(6),relation.bySignOnly?'sign':'degree',
      relation.signedPhaseError.toFixed(6),relation.masterWindow.toFixed(6),
      Number.isFinite(relation.windowFraction)?relation.windowFraction.toFixed(6):String(relation.windowFraction),
      relation.coherence.toFixed(8),relation.left.house,relation.right.house,relation.left.sign,relation.right.sign,relation.bySignOnly?'':relation.left.value,relation.bySignOnly?'':relation.right.value
    ].join('|')).join(';');
  }
  function relationshipRowsIntact(relations){
    const list=document.getElementById('skyFoundationRelationshipList');if(!list)return false;
    const rows=[...list.children].filter(node=>node.classList?.contains('sky-foundation-relationship-row')&&
      String(node.dataset.relationshipMode||'A-B').toUpperCase()==='A-B');
    if(rows.length!==relations.length)return false;
    const identity=(left,aspect,right)=>left+'|'+aspect+'|'+right;
    const byIdentity=new Map(rows.map(row=>[identity(row.dataset.leftPlacement,row.dataset.aspect,row.dataset.rightPlacement),row]));
    if(byIdentity.size!==rows.length)return false;
    return relations.every(relation=>{
      const row=byIdentity.get(identity(relation.left.id,relation.aspect.id,relation.right.id));
      if(!row||Number(row.dataset.sourceOrb).toFixed(6)!==relation.orb.toFixed(6))return false;
      const houseLeft=relation.left.house;
      const houseRight=relation.right.house;
      return (row.dataset.leftHouse==null?null:Number(row.dataset.leftHouse))===houseLeft&&
        (row.dataset.rightHouse==null?null:Number(row.dataset.rightHouse))===houseRight;
    });
  }
    function coordinate(record){const p=window.RelphiSkyCoordinatePrecision.format(record.value);return{sign:p.signIndex,text:p.text}}

  function showResultsView(view){
    const results=document.getElementById('skyFoundationResults');if(!results)return;
    const selected=view==='configurations'?'configurations':'relationships';
    if(results.dataset.resultView===selected)return;
    results.dataset.resultView=selected;
    results.querySelectorAll('[data-result-tab]').forEach(tab=>{const active=tab.dataset.resultTab===selected;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1});
    window.dispatchEvent(new CustomEvent('relphi:sky-results-view-changed',{detail:{view:selected}}));
  }
  function ensurePanel(){
    let panel=document.getElementById('skyFoundationRelationships');if(panel)return panel;
    const comparison=document.getElementById('skyFoundationComparison');if(!comparison)return null;
    const results=document.createElement('section');results.id='skyFoundationResults';results.className='sky-foundation-results-panel';results.setAttribute('aria-label','Sky aspects and configurations');
    results.innerHTML='<div class="sky-results-tabs" role="tablist" aria-label="Sky aspects and configurations"><button type="button" id="skyResultsRelationshipsTab" role="tab" aria-controls="skyFoundationRelationships" data-result-tab="relationships">Aspects</button><button type="button" id="skyResultsConfigurationsTab" role="tab" aria-controls="skyFoundationConfigurations" data-result-tab="configurations">Configurations</button></div>';
    const tabs=results.querySelector('.sky-results-tabs');
    tabs.addEventListener('click',event=>{const tab=event.target.closest('[data-result-tab]');if(tab)showResultsView(tab.dataset.resultTab)});
    tabs.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const tab=event.target.closest('[data-result-tab]');if(!tab)return;event.preventDefault();const next=event.key==='Home'?'relationships':event.key==='End'?'configurations':tab.dataset.resultTab==='relationships'?'configurations':'relationships';showResultsView(next);tabs.querySelector('[data-result-tab="'+next+'"]').focus()});
    panel=document.createElement('section');panel.id='skyFoundationRelationships';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','skyResultsRelationshipsTab');panel.innerHTML='<header class="sky-foundation-relationships-heading" aria-label="Aspect controls"><div class="sky-relationship-heading-actions"><span id="skyFoundationRelationshipCount">0/0</span></div><button id="skyFoundationClearIsolation" type="button" hidden>Clear</button></header><div id="skyFoundationRelationshipList"></div><p id="skyFoundationRelationshipEmpty" hidden>No aspects involve this selection.</p>';results.appendChild(panel);comparison.appendChild(results);showResultsView('relationships');
    panel.querySelector('#skyFoundationClearIsolation').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;applyState()});return panel;
  }
  function glyphSlot(role,label){
    const slot=document.createElement('span');
    slot.className='sky-foundation-relationship-glyph sky-foundation-relationship-glyph--'+role;
    slot.dataset.glyphRole=role;
    slot.setAttribute('aria-label',label);
    return slot;
  }
  function sourceHouseCoordinate(small,coordinateValue,house,field){
    const marker=window.RelphiHouseMedallion?.decorateCoordinate?.(small,coordinateValue,house,field,false);
    if(!marker)throw new Error('House medallion source primitive is unavailable.');
  }
  async function renderRows(relations){
    const list=document.getElementById('skyFoundationRelationshipList'),count=document.getElementById('skyFoundationRelationshipCount');if(!list||!count)return;
    const selectionCleared=document.getElementById('skyFoundationRoot')?.dataset.relationshipSelectionCleared==='true',selected=selectionCleared?null:document.querySelector('.sky-foundation-relationship-row:not([data-configuration-aspect])[aria-current="true"]');const selectedKey=selected?[selected.dataset.leftPlacement,selected.dataset.aspect,selected.dataset.rightPlacement,selected.getAttribute('aria-label')].join('|'):'';
    const expanded=window.RelphiInlineRelationship?.selected?.();const expandedKey=expanded?.dataset.learnRelationship==='true'?relationshipIdentity(expanded):'';
    // Learn's zodiac relationships never change identity as the house cusps move.
    // Keep their glyph hosts, focus and scroll position; only update house coordinates.
    const existing=[...list.children].filter(row=>row.matches('[data-learn-relationship="true"]'));
    const key=(left,aspect,right)=>[left,aspect,right].join('|');
    const byIdentity=new Map(existing.map(row=>[key(row.dataset.leftPlacement,row.dataset.aspect,row.dataset.rightPlacement),row]));
    const rowFor=relation=>byIdentity.get(key(relation.left.id,relation.aspect.id,relation.right.id));
    if(relations.length&&existing.length===relations.length&&byIdentity.size===relations.length&&relations.every(relation=>{const row=rowFor(relation);return relation.learn&&relation.bySignOnly&&row?.dataset.bySignOnly==='true'&&Number(row.dataset.sourceOrb).toFixed(6)===relation.orb.toFixed(6)})){
      for(const relation of relations){
        const row=rowFor(relation),left=String(relation.left.house),right=String(relation.right.house);
        if(row.dataset.leftHouse===left&&row.dataset.rightHouse===right)continue;
        row.dataset.leftHouse=left;row.dataset.rightHouse=right;
        // The existing relationship layout owner refreshes these coordinates
        // on the interactions-ready event, without replacing the row.
        delete row.dataset.relationshipLayout;
      }
      if(expandedKey){const replacement=existing.find(row=>relationshipIdentity(row)===expandedKey);if(replacement)window.RelphiInlineRelationship?.expand?.(replacement)}
      return;
    }
    list.replaceChildren();count.textContent=relations.length+'/'+relations.length;count.dataset.total=String(relations.length);
    relations.forEach((relation,index)=>{
      const left=coordinate(relation.left),right=coordinate(relation.right),row=document.createElement('button');
      const learnHouses=relation.learn?{left:relation.left.house,right:relation.right.house}:null;row.type='button';row.className='sky-foundation-relationship-row';row.dataset.relationshipSelection='true';row.dataset.relationIndex=String(index);row.dataset.relationshipMode='A-B';row.dataset.relationScope='inter';row.dataset.leftSky='A';row.dataset.rightSky='B';row.dataset.aspect=relation.aspect.id;if(relation.learn)row.dataset.learnRelationship='true';if(relation.bySignOnly)row.dataset.bySignOnly='true';row.dataset.leftPlacement=relation.left.id;row.dataset.rightPlacement=relation.right.id;row.dataset.sourceOrb=relation.orb.toFixed(6);row.dataset.harmonicOrder=String(relation.harmonicOrder);row.dataset.harmonicNumerator=String(relation.harmonicNumerator);row.dataset.phaseError=relation.phaseError.toFixed(6);row.dataset.aspectDistance=String(relation.distance);row.dataset.signedPhaseError=relation.signedPhaseError.toFixed(6);row.dataset.harmonicWindow=relation.masterWindow.toFixed(6);row.dataset.windowFraction=Number.isFinite(relation.windowFraction)?relation.windowFraction.toFixed(6):String(relation.windowFraction);row.dataset.harmonicCoherence=relation.coherence.toFixed(8);if(relation.learn){row.dataset.leftHouse=String(learnHouses.left);row.dataset.rightHouse=String(learnHouses.right);}else{if(relation.left.house!=null)row.dataset.leftHouse=String(relation.left.house);if(relation.right.house!=null)row.dataset.rightHouse=String(relation.right.house);}row.dataset.leftSign=String(left.sign);row.dataset.rightSign=String(right.sign);row.setAttribute('aria-label',relation.learn&&relation.bySignOnly?relation.left.entry.name+' '+relation.aspect.id+' '+relation.right.entry.name:relation.left.entry.name+' '+relation.aspect.id+' '+relation.right.entry.name+(relation.bySignOnly?', by sign':', orb '+relation.orb.toFixed(2)+' degrees, harmonic '+relation.harmonicOrder+', phase error '+relation.phaseError.toFixed(2)+' degrees, coherence '+relation.coherencePercent.toFixed(0)+' percent'));
      const leftGlyph=glyphSlot('left',relation.left.entry.name),aspectGlyph=glyphSlot('aspect',relation.aspect.id),rightGlyph=glyphSlot('right',relation.right.entry.name),leftCopy=document.createElement('span'),rightCopy=document.createElement('span'),leftMeta=document.createElement('small'),rightMeta=document.createElement('small');
      leftCopy.className=rightCopy.className='sky-foundation-relationship-copy';
      leftCopy.append(document.createTextNode(relation.left.entry.name),leftMeta);rightCopy.append(document.createTextNode(relation.right.entry.name),rightMeta);
      if(relation.learn&&relation.bySignOnly){sourceHouseCoordinate(leftMeta,'House',learnHouses.left,'left-house');sourceHouseCoordinate(rightMeta,'House',learnHouses.right,'right-house')}else{if(relation.left.house!=null)sourceHouseCoordinate(leftMeta,left.text,relation.left.house,'left-house');else leftMeta.textContent=left.text;if(relation.right.house!=null)sourceHouseCoordinate(rightMeta,right.text,relation.right.house,'right-house');else rightMeta.textContent=right.text;}
      row.append(leftGlyph,leftCopy,aspectGlyph,rightGlyph,rightCopy);list.appendChild(row);
      const key=[row.dataset.leftPlacement,row.dataset.aspect,row.dataset.rightPlacement,row.getAttribute('aria-label')].join('|');if(key===selectedKey)row.setAttribute('aria-current','true');
    });
    if(expandedKey){const replacement=[...list.querySelectorAll('[data-learn-relationship="true"]')].find(row=>relationshipIdentity(row)===expandedKey);if(replacement)window.RelphiInlineRelationship?.expand?.(replacement)}
  }
  function annotateHouseLayer(layerName,slot){const layer=document.querySelector(`[data-layer="${layerName}"]`);if(!layer)return;Array.from(layer.children).filter(node=>node.tagName?.toLowerCase()==='path').forEach((node,index)=>{node.classList.add('sky-foundation-interactive','sky-foundation-house-sector');Object.assign(node.dataset,{interactive:'house',focusPiece:'house',sky:slot,house:String(index+1)});node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',window.RelphiSkyStartupMode?.readMode?.()==='learn'?`House ${index+1}`:`Sky ${slot} house ${index+1}`)})}
  function annotateSigns(){const layer=document.querySelector('[data-layer="zodiac"]');if(!layer)return;const paths=Array.from(layer.children).filter(node=>node.tagName?.toLowerCase()==='path'),glyphs=Array.from(layer.children).filter(node=>node.tagName?.toLowerCase()==='g');paths.forEach((node,index)=>{node.classList.add('sky-foundation-interactive','sky-foundation-sign-sector');Object.assign(node.dataset,{interactive:'sign',focusPiece:'sign',sign:String(index)});node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',SIGN_NAMES[index])});glyphs.forEach((node,index)=>{node.classList.add('sky-foundation-sign-glyph');Object.assign(node.dataset,{focusPiece:'sign',sign:String(index)});node.style.pointerEvents='none'})}
  function annotatePlacements(listA,listB){
    const maps={A:new Map(listA.map(record=>[record.id,record])),B:new Map(listB.map(record=>[record.id,record]))},nodes=Array.from(document.querySelectorAll('[data-layer="placements"] > g[data-sky][data-placement]')),leaders=Array.from(document.querySelectorAll('[data-layer="leaders"] > line'));
    nodes.forEach(node=>{const slot=node.dataset.sky,record=maps[slot]?.get(node.dataset.placement);if(!record)return;node.classList.add('sky-foundation-interactive','sky-foundation-placement');Object.assign(node.dataset,{interactive:'placement',focusPiece:'placement',sign:String(record.sign),house:String(record.house)});node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',`Sky ${slot} ${record.entry.name}, house ${record.house}`);for(const leader of leaders.filter(line=>line.dataset.sky===slot&&line.dataset.placement===record.id)){leader.classList.add('sky-foundation-focus-piece');Object.assign(leader.dataset,{focusPiece:'leader',sign:String(record.sign),house:String(record.house)})}});
  }
  function relationKey(left,aspect,right,orb){return`${left}|${aspect}|${right}|${Number(orb).toFixed(6)}`}
  function annotateAspects(relations){
    const indexes=new Map();relations.forEach((relation,index)=>indexes.set(relationKey(relation.left.id,relation.aspect.id,relation.right.id,relation.orb),index));
    Array.from(document.querySelectorAll('[data-layer="aspects"] > line:not(.sky-foundation-aspect-hit)')).forEach(line=>{
      const mode=String(line.dataset.relationshipMode||'').toUpperCase();
      if(mode==='A-A'||mode==='B-B'){
        line.classList.add('sky-foundation-interactive','sky-foundation-aspect');
        line.dataset.interactive='aspect';line.dataset.focusPiece='aspect';line.style.removeProperty('pointer-events');
        return;
      }
      const index=indexes.get(relationKey(line.dataset.leftPlacement,line.dataset.aspect,line.dataset.rightPlacement,line.dataset.orb)),relation=relations[index];
      if(!relation){delete line.dataset.relationIndex;return}
      line.classList.add('sky-foundation-interactive','sky-foundation-aspect');
      Object.assign(line.dataset,{interactive:'aspect',focusPiece:'aspect',relationIndex:String(index),relationshipMode:'A-B',leftSky:'A',rightSky:'B',aspect:relation.aspect.id,leftPlacement:relation.left.id,rightPlacement:relation.right.id,leftHouse:relation.left.house==null?'':String(relation.left.house),rightHouse:relation.right.house==null?'':String(relation.right.house),leftSign:String(relation.left.sign),rightSign:String(relation.right.sign),harmonicOrder:String(relation.harmonicOrder),harmonicNumerator:String(relation.harmonicNumerator),phaseError:relation.phaseError.toFixed(6),harmonicCoherence:relation.coherence.toFixed(8)});
      line.setAttribute('tabindex','0');line.setAttribute('role','button');line.setAttribute('aria-label',relation.learn&&relation.bySignOnly?`${relation.left.entry.name} ${relation.aspect.id} ${relation.right.entry.name}, by sign`:`Sky A ${relation.left.entry.name} ${relation.aspect.id} Sky B ${relation.right.entry.name}, harmonic ${relation.harmonicOrder}, phase error ${relation.phaseError.toFixed(2)} degrees`);line.style.removeProperty('pointer-events')
    })
  }
  function ledgerRecord(row,list){
    const id=row.dataset.canonicalLedgerIdentity;
    return id?list.find(record=>record.id===id)||null:null;
  }
  function annotateLedger(slot,list){
    const panel=document.getElementById(slot==='A'?'skyFoundationA':'skyFoundationB');if(!panel)return;
    panel.querySelectorAll('.sky-foundation-row').forEach(row=>{
      const record=ledgerRecord(row,list);
      if(!record){delete row.dataset.interactive;delete row.dataset.sky;delete row.dataset.placement;delete row.dataset.house;delete row.dataset.sign;row.removeAttribute('tabindex');row.removeAttribute('role');return}
      Object.assign(row.dataset,{interactive:'placement',sky:slot,placement:record.id,house:String(record.house),sign:String(record.sign)});
      row.setAttribute('tabindex','0');row.setAttribute('role','button');row.setAttribute('aria-label',`Sky ${slot} ${record.entry.name}, house ${record.house}`)
    })
  }

  function relationshipSlots(node){
    const left=String(node?.dataset?.leftSky||'').toUpperCase(),right=String(node?.dataset?.rightSky||'').toUpperCase(),mode=String(node?.dataset?.relationshipMode||'').toUpperCase();
    return{left:left==='A'||left==='B'?left:mode==='B-B'?'B':'A',right:right==='A'||right==='B'?right:mode==='A-A'?'A':'B'}
  }
  function relationshipIdentity(node){return HARMONIC.relationshipIdentity(node)}
  function specFrom(node){const kind=node?.dataset?.interactive;if(kind==='house')return{kind,sky:node.dataset.sky,value:Number(node.dataset.house)};if(kind==='sign')return{kind,sky:null,value:Number(node.dataset.sign)};if(kind==='placement')return{kind,sky:node.dataset.sky,value:node.dataset.placement};if(kind==='aspect')return{kind,sky:null,value:relationshipIdentity(node)};return null}
  function selectionLabel(spec){
    if(!spec)return'';
    if(spec.kind==='placement'){
      const list=spec.sky==='A'?current.listA:current.listB;
      return String(list.find(record=>record.id===spec.value)?.entry?.name||spec.value||'');
    }
    if(spec.kind==='sign')return SIGN_NAMES[Number(spec.value)]||'';
    if(spec.kind==='house')return 'House '+String(spec.value||'');
    if(spec.kind==='aspect')return String(spec.value||'');
    return String(spec.value||'');
  }
  function selectionSource(node){
    if(node?.closest?.('#skyFoundationLearnCore'))return'Sky Card Core';
    if(node?.closest?.('.sky-foundation-row[data-placement]'))return'Placements';
    if(node?.closest?.('#skyFoundationWheelMount'))return'Zodiac Wheel';
    if(node?.closest?.('[data-sky-vocab-panel]'))return'Vocab';
    return'Sky Chart';
  }
  function originFromNode(node,spec){
    if(!spec)return null;
    return Object.freeze({
      kind:spec.kind,
      sky:spec.sky||null,
      value:spec.value,
      label:selectionLabel(spec),
      source:selectionSource(node)
    });
  }
  function originFromExternal(raw,spec){
    if(!spec)return null;
    const supplied=raw?.origin&&typeof raw.origin==='object'?raw.origin:{};
    return Object.freeze({
      kind:spec.kind,
      sky:spec.sky||null,
      value:spec.value,
      label:String(supplied.label||raw?.label||selectionLabel(spec)||''),
      source:String(supplied.source||raw?.source||'External')
    });
  }
  function same(a,b){return!!a&&!!b&&a.kind===b.kind&&a.sky===b.sky&&a.value===b.value}
  function relationMatches(relation,index,state){if(!state)return true;if(state.kind==='aspect')return String(index)===String(state.value);if(state.kind==='sign')return relation.left.sign===state.value||relation.right.sign===state.value;if(state.kind==='house')return state.sky==='A'?relation.left.house===state.value:relation.right.house===state.value;if(state.kind==='placement')return state.sky==='A'?relation.left.id===state.value:relation.right.id===state.value;return true}
  function arcsOverlap(start,span,targetStart,targetSpan){const samples=[start,norm(start+span-.0001),targetStart,norm(targetStart+targetSpan-.0001)];const inside=(value,arcStart,arcSpan)=>norm(value-arcStart)<arcSpan;return samples.some((value,index)=>index<2?inside(value,targetStart,targetSpan):inside(value,start,span))}
  function housesForSign(houseCusps,sign){const result=[];const targetStart=sign*30;houseCusps.forEach((start,index)=>{const span=norm(houseCusps[(index+1)%12]-start)||30;if(arcsOverlap(start,span,targetStart,30))result.push(index+1)});return result}
  const PERSISTENT_HIDDEN_CLASSES=['sky-foundation-single-sky-cross-hidden','sky-chart-filter-hidden','sky-chart-orb-hidden','sky-orb-filter-hidden','sky-chart-multiselect-hidden','sky-chart-house-multiselect-hidden','sky-chart-aspect-multiselect-hidden','sky-chart-sign-filter-hidden','sky-chart-zodiac-filter-hidden','sky-chart-semantic-hidden'];
  function rowSlots(row){return relationshipSlots(row)}
  function rowEligibleForWheel(row){return!PERSISTENT_HIDDEN_CLASSES.some(name=>row.classList.contains(name))}
  // Share house illumination through the comparison ring by zodiac longitude,
  // not by assuming that the two skies have the same house divisions.
  function houseFocusPlacements(state){
    const keys=new Set();
    if(state?.kind!=='house'||!['A','B'].includes(state.sky))return keys;
    const house=Number(state.value),cusps=state.sky==='A'?current.cuspsA:current.cuspsB;
    if(!Number.isInteger(house)||house<1||house>12||cusps.length!==12)return keys;
    const own=state.sky==='A'?current.listA:current.listB;
    const other=state.sky==='A'?current.listB:current.listA;
    own.filter(record=>record.house===house).forEach(record=>keys.add(`${record.sky}:${record.id}`));
    const start=cusps[house-1],span=norm(cusps[house%12]-start)||30;
    other.forEach(record=>{
      if(norm(record.value-start)<span)keys.add(`${record.sky}:${record.id}`);
    });
    return keys;
  }
  function rowMatchesState(row,state,houseKeys){
    if(!state)return true;
    const slots=rowSlots(row);
    if(state.kind==='aspect')return relationshipIdentity(row)===String(state.value);
    if(state.kind==='ruler'){const signs=window.RelphiSkyCardHitsStructure?.templateRulerSigns(state.value)||[];return signs.includes(Number(row.dataset.leftSign))||signs.includes(Number(row.dataset.rightSign))}
    if(state.kind==='sign')return Number(row.dataset.leftSign)===state.value||Number(row.dataset.rightSign)===state.value;
    if(state.kind==='house'&&window.RelphiSkyStartupMode?.readMode?.()==='learn'){
      return Number(row.dataset.leftHouse)===Number(state.value)||Number(row.dataset.rightHouse)===Number(state.value);
    }
    if(state.kind==='house')return (slots.left===state.sky&&Number(row.dataset.leftHouse)===state.value)||
      (slots.right===state.sky&&Number(row.dataset.rightHouse)===state.value)||
      !!houseKeys?.has(`${slots.left}:${row.dataset.leftPlacement}`)||
      !!houseKeys?.has(`${slots.right}:${row.dataset.rightPlacement}`);
    if(state.kind==='placement')return(slots.left===state.sky&&row.dataset.leftPlacement===state.value)||(slots.right===state.sky&&row.dataset.rightPlacement===state.value);
    return true;
  }
  function keepSets(state){
    const matched=new Set(),relationships=new Set(),placements=new Set(),houses=new Set(),signs=new Set();
    const houseKeys=houseFocusPlacements(state);
    document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row[data-relation-index]').forEach(row=>{
      if(!rowEligibleForWheel(row)||!rowMatchesState(row,state,houseKeys))return;
      const slots=rowSlots(row),index=String(row.dataset.relationIndex||''),identity=relationshipIdentity(row);if(index)matched.add(index);if(identity)relationships.add(identity);
      if(row.dataset.leftPlacement)placements.add(`${slots.left}:${row.dataset.leftPlacement}`);
      if(row.dataset.rightPlacement)placements.add(`${slots.right}:${row.dataset.rightPlacement}`);
      if(row.dataset.leftHouse)houses.add(`${slots.left}:${row.dataset.leftHouse}`);
      if(row.dataset.rightHouse)houses.add(`${slots.right}:${row.dataset.rightHouse}`);
      if(row.dataset.leftSign!=='')signs.add(Number(row.dataset.leftSign));
      if(row.dataset.rightSign!=='')signs.add(Number(row.dataset.rightSign));
    });
    if(state?.kind==='house'){
      houses.add(`${state.sky}:${state.value}`);
      [...current.listA,...current.listB].forEach(record=>{
        const key=`${record.sky}:${record.id}`;
        if(!houseKeys.has(key))return;
        placements.add(key);
        signs.add(record.sign);
        if(record.house!=null)houses.add(`${record.sky}:${record.house}`);
      });
    }
    if(state?.kind==='sign'){signs.add(state.value);[...current.listA,...current.listB].filter(record=>record.sign===state.value).forEach(record=>placements.add(`${record.sky}:${record.id}`));housesForSign(current.cuspsA,state.value).forEach(house=>houses.add(`A:${house}`));housesForSign(current.cuspsB,state.value).forEach(house=>houses.add(`B:${house}`))}
    if(state?.kind==='placement'){
      placements.add(`${state.sky}:${state.value}`);
      const list=state.sky==='A'?current.listA:current.listB,record=list.find(item=>item.id===state.value);if(record){if(record.house!=null)houses.add(`${state.sky}:${record.house}`);signs.add(record.sign)}
      // Placement hover is a relationship-model operation, not a DOM-order operation.
      // Resolve A↔B counterparts from the canonical relation set, then honor the
      // rendered row's current filter eligibility for that exact relationship.
      const eligible=new Set();
      document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row[data-relation-index]').forEach(row=>{if(String(row.dataset.relationshipMode||'A-B').toUpperCase()==='A-B'&&rowEligibleForWheel(row))eligible.add(relationshipIdentity(row))});
      current.relations.forEach(relation=>{
        const identity=`A:${relation.left.id}|${relation.aspect.id}|B:${relation.right.id}`;
        if(!eligible.has(identity))return;
        if(state.sky==='A'&&relation.left.id===state.value)placements.add(`B:${relation.right.id}`);
        if(state.sky==='B'&&relation.right.id===state.value)placements.add(`A:${relation.left.id}`);
      });
    }
    // Rendered aspect geometry is the authority for wheel isolation. Relationship
    // rows can be filtered, reordered or temporarily hidden independently of lines.
    // Build the visible endpoints from the actual line being displayed so an
    // isolated aspect never loses its two placements.
    if(state&&(state.kind==='placement'||state.kind==='aspect'||state.kind==='house'||state.kind==='sign')){
      const lineVisible=line=>{
        if(line.hidden||line.style.display==='none')return false;
        const skip=['sky-chart-filter-hidden','sky-chart-orb-hidden','sky-orb-filter-hidden',
          'sky-chart-multiselect-hidden','sky-chart-aspect-multiselect-hidden',
          'sky-chart-house-multiselect-hidden','sky-chart-sign-filter-hidden',
          'sky-chart-semantic-hidden'];
        return !skip.some(name=>line.classList.contains(name));
      };
      document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)').forEach(line=>{
        if(!lineVisible(line)&&!(state.kind==='aspect'&&relationshipIdentity(line)===String(state.value)))return;
        const identity=relationshipIdentity(line),slots=relationshipSlots(line);
        const left=String(line.dataset.leftPlacement||''),right=String(line.dataset.rightPlacement||'');
        if(!left||!right||!identity)return;
        const matches=state.kind==='aspect'?identity===String(state.value):
          state.kind==='house'&&window.RelphiSkyStartupMode?.readMode?.()==='learn'?(Number(line.dataset.leftHouse)===Number(state.value)||Number(line.dataset.rightHouse)===Number(state.value)):
          state.kind==='house'?((slots.left===state.sky&&Number(line.dataset.leftHouse)===state.value)||
            (slots.right===state.sky&&Number(line.dataset.rightHouse)===state.value)||
            houseKeys.has(`${slots.left}:${left}`)||houseKeys.has(`${slots.right}:${right}`)):
          state.kind==='sign'?Number(line.dataset.leftSign)===state.value||Number(line.dataset.rightSign)===state.value:
          ((slots.left===state.sky&&left===state.value)||(slots.right===state.sky&&right===state.value));
        if(!matches)return;
        relationships.add(identity);
        for(const [slot,id,side] of [[slots.left,left,'left'],[slots.right,right,'right']]){
          placements.add(slot+':'+id);
          const house=line.dataset[side+'House'],sign=line.dataset[side+'Sign'];
          if(house!==undefined&&house!=='')houses.add(slot+':'+house);
          if(sign!==undefined&&sign!=='')signs.add(Number(sign));
        }
      });
    }
    // Real-sky sector focus illuminates membership, not the remote endpoints
    // of retained aspects. A locked placement outside the previewed sector is
    // still selected logically, but its marker and leader share this keep set.
    if(window.RelphiSkyStartupMode?.readMode?.()!=='learn'){
      if(state?.kind==='house'){
        placements.clear();
        houseKeys.forEach(key=>placements.add(key));
      }else if(state?.kind==='sign'){
        placements.clear();
        [...current.listA,...current.listB].filter(record=>record.sign===state.value).forEach(record=>placements.add(`${record.sky}:${record.id}`));
      }
    }
    if(window.RelphiSkyStartupMode?.readMode?.()==='learn'){
      if(state?.kind==='ruler'){signs.clear();(window.RelphiSkyCardHitsStructure?.templateRulerSigns(state.value)||[]).forEach(sign=>signs.add(sign));}
      houses.clear();
      signs.forEach(sign=>housesForSign(current.cuspsA,sign).forEach(house=>houses.add(`A:${house}`)));
    }
    return{matched,relationships,placements,houses,signs,houseKeys};
  }
  function kept(node,keep){const type=node.dataset.focusPiece;if(type==='aspect')return keep.relationships.has(relationshipIdentity(node));if(type==='house')return keep.houses.has(`${node.dataset.sky}:${node.dataset.house}`);if(type==='sign')return keep.signs.has(Number(node.dataset.sign));if(type==='placement'||type==='leader')return keep.placements.has(`${node.dataset.sky}:${node.dataset.placement}`);return false}
  function matchesNode(node,state){if(!state)return false;const type=node.dataset.interactive;if(state.kind==='aspect')return type==='aspect'&&relationshipIdentity(node)===String(state.value);if(state.kind==='house')return type==='house'&&node.dataset.sky===state.sky&&Number(node.dataset.house)===state.value;if(state.kind==='sign')return type==='sign'&&Number(node.dataset.sign)===state.value;if(state.kind==='placement')return type==='placement'&&node.dataset.sky===state.sky&&node.dataset.placement===state.value;return false}
  function intraskyRow(row){const mode=String(row?.dataset?.relationshipMode||'').toUpperCase();return mode==='A-A'||mode==='B-B'}
  function rowEndpointSky(row,side){
    const explicit=String(row?.dataset?.[side==='left'?'leftSky':'rightSky']||'').toUpperCase();
    if(explicit==='A'||explicit==='B')return explicit;
    const mode=String(row?.dataset?.relationshipMode||'A-B').toUpperCase();
    if(mode==='A-A')return'A';
    if(mode==='B-B')return'B';
    return side==='left'?'A':'B';
  }
  function rowWheelState(row){
    if(!row)return null;
    const index=String(row.dataset.relationIndex||''),leftSky=rowEndpointSky(row,'left'),rightSky=rowEndpointSky(row,'right'),leftId=String(row.dataset.leftPlacement||''),rightId=String(row.dataset.rightPlacement||''),aspect=String(row.dataset.aspect||'');
    if(!leftId||!rightId||!aspect)return null;
    return{
      kind:'relationship-row',
      index:index||null,
      key:relationshipIdentity(row),
      aspect,
      left:{sky:leftSky,id:leftId,house:Number(row.dataset.leftHouse),sign:Number(row.dataset.leftSign)},
      right:{sky:rightSky,id:rightId,house:Number(row.dataset.rightHouse),sign:Number(row.dataset.rightSign)}
    };
  }
  function sameRowState(a,b){return!!a&&!!b&&a.key===b.key}
  function rowLineMatches(node,state){
    if(!state||node.dataset.focusPiece!=='aspect')return false;
    return relationshipIdentity(node)===state.key;
  }
  function rowKeeps(node,state){
    if(!state)return false;
    const type=node.dataset.focusPiece;
    if(type==='aspect')return rowLineMatches(node,state);
    if(type==='placement'||type==='leader'){
      const key=`${node.dataset.sky}:${node.dataset.placement}`;
      return key===`${state.left.sky}:${state.left.id}`||key===`${state.right.sky}:${state.right.id}`;
    }
    if(type==='house'){
      if(window.RelphiSkyStartupMode?.readMode?.()==='learn')return [state.left.house,state.right.house].includes(Number(node.dataset.house));
      const key=`${node.dataset.sky}:${Number(node.dataset.house)}`;
      return (Number.isFinite(state.left.house)&&key===`${state.left.sky}:${state.left.house}`)||(Number.isFinite(state.right.house)&&key===`${state.right.sky}:${state.right.house}`);
    }
    if(type==='sign'){
      const sign=Number(node.dataset.sign);
      return (Number.isFinite(state.left.sign)&&sign===state.left.sign)||(Number.isFinite(state.right.sign)&&sign===state.right.sign);
    }
    return false;
  }
  function rowMarksNode(node,state){return node.dataset.focusPiece==='aspect'&&rowLineMatches(node,state)}
  let relationshipFilterViewportKey='';
  function applyState(){
    const rulerPreview=hoverState?.kind==='ruler'?hoverState:null;
    const placementPreview=hoverState?.kind==='placement'&&!wheelOnlyExternal?hoverState:null;
    const focusState=placementPreview||lockedState||(!rowLockedState&&!rulerPreview&&hoverState),aspectFocus=focusState?.kind==='aspect',filterState=aspectFocus?null:focusState,filterKeep=keepSets(focusState),rowState=rowLockedState||rowHoverState,wheelFocus=hoverState||(!rowState?focusState:null),wheelKeep=hoverState?keepSets(hoverState):filterKeep,wheelState=wheelFocus||rowState,wheel=document.querySelector('#skyFoundationWheelMount > .sky-foundation-wheel');
    if(wheel){
      // Read the eligible aspect styles in one batch before mutating any
      // classes. Interleaved style reads/writes on hundreds of lines force
      // synchronous style recalculation on each placement focus transition.
      const focusPieces=wheel.querySelectorAll('[data-focus-piece]'),aspectTabStops=new Map();
      focusPieces.forEach(node=>{if(node.dataset.focusPiece==='aspect')aspectTabStops.set(node,aspectInteractive(node)?'0':'-1')});
      wheel.classList.toggle('has-isolation',!!wheelState);
      wheel.classList.toggle('has-locked-isolation',!!(lockedState||rowLockedState));
      focusPieces.forEach(node=>{
        const isRowDriven=!wheelFocus&&!!rowState,isKept=!!wheelState&&(isRowDriven?rowKeeps(node,rowState):kept(node,wheelKeep)||!!wheelFocus&&wheelFocus.kind==='aspect'&&matchesNode(node,wheelFocus)),type=node.dataset.focusPiece;
        node.classList.toggle('is-kept',isKept);
        if(type==='aspect'&&node.getAttribute('tabindex')!==aspectTabStops.get(node))node.setAttribute('tabindex',aspectTabStops.get(node));
        node.classList.toggle('is-aspect-endpoint',(isRowDriven||aspectFocus)&&isKept&&(type==='placement'||type==='leader'));
        node.classList.toggle('is-selected',!!lockedState&&matchesNode(node,lockedState)||(!!rowLockedState&&rowMarksNode(node,rowLockedState)));
        node.classList.toggle('is-hovered',!!hoverState&&matchesNode(node,hoverState)||(!filterState&&!rowLockedState&&!!rowHoverState&&rowMarksNode(node,rowHoverState)));
      });
    }
    // Flashlight consumes the actual projected wheel focus, not list filtering.
    window.dispatchEvent(new CustomEvent('relphi:sky-wheel-focus-projected',{detail:{state:wheelFocus?{...wheelFocus,mode:hoverState?'hover':'selected'}:null}}));
    // A ruler hover previews the wheel only; the click lock owns the expanded
    // tile and the Relationships list, including when previewing another ruler.
    if(rulerPreview||hoverState&&(lockedState||rowLockedState))return;
    updateLearnCore(lockedState);
    if(wheelOnlyExternal)return;
    ['A','B'].forEach(slot=>{const panel=document.getElementById(slot==='A'?'skyFoundationA':'skyFoundationB');if(!panel)return;panel.classList.toggle('has-ledger-isolation',!!filterState);panel.querySelectorAll('.sky-foundation-row[data-placement]').forEach(row=>{row.classList.toggle('is-kept',!!filterState&&filterKeep.placements.has(`${slot}:${row.dataset.placement}`));const selected=!!lockedState&&matchesNode(row,lockedState);
      row.classList.toggle('is-selected',selected);
      if(row.placementDetail&&row.getAttribute('aria-expanded')!==String(selected)){
        row.setAttribute('aria-expanded',String(selected));
        if(selected)row.insertAdjacentHTML('afterend',row.placementDetail());
        else if(row.nextElementSibling?.matches('.sky-placement-expanded'))row.nextElementSibling.remove();
      }row.classList.toggle('is-hovered',!!hoverState&&!lockedState&&matchesNode(row,hoverState))})});
    // A clicked/tapped wheel selection temporarily narrows the Relationships
    // scroll window. Hover is preview-only; never hide tiles while hovering.
    // Preserve source eligibility and DOM rows; clearing the lock restores them.
    document.querySelectorAll('.sky-foundation-relationship-row:not([data-configuration-aspect])').forEach(row=>{
      const matches=!filterState||rowMatchesState(row,filterState,filterKeep.houseKeys);
      const temporarilyExcluded=!!lockedState&&!matches;
      row.classList.toggle('is-wheel-dimmed',!!filterState&&!matches);
      row.classList.toggle('is-wheel-selection-excluded',temporarilyExcluded);
      if(rowEligibleForWheel(row)){
        if(row.hidden)row.hidden=false;
        const aria=temporarilyExcluded?'true':'false';if(row.getAttribute('aria-hidden')!==aria)row.setAttribute('aria-hidden',aria);
      }
    });
    const allRows=[...document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row[data-relation-index]')];
    // Only a new committed non-aspect filter changes the result set's viewport.
    // Hover and repeated projection passes must never reposition the list.
    const viewportKey=lockedState&&lockedState.kind!=='aspect'?JSON.stringify([lockedState.kind,lockedState.sky,lockedState.value]):'';
    if(viewportKey!==relationshipFilterViewportKey){
      relationshipFilterViewportKey=viewportKey;
      const list=document.getElementById('skyFoundationRelationshipList');
      if(list)list.scrollTo({top:0,behavior:'instant'});
    }
    // This label represents the list the user can actually inspect, not the
    // pre-selection total. Hover is preview-only and never changes the count.
    const visibleCount=allRows.filter(row=>rowEligibleForWheel(row)&&!row.hidden&&
      (!lockedState||!row.classList.contains('is-wheel-selection-excluded'))).length;
    const count=document.getElementById('skyFoundationRelationshipCount'),
      empty=document.getElementById('skyFoundationRelationshipEmpty'),
      clear=document.getElementById('skyFoundationClearIsolation');
    if(count&&!window.RelphiSkyStartupMode?.usesSignAspects?.()){
      if(count.textContent!==String(visibleCount))count.textContent=String(visibleCount);
      count.dataset.matchCount=String(visibleCount);
      count.dataset.countLabel='matches';
      count.setAttribute('aria-label',visibleCount+' matching aspects');
    }
    if(empty&&!window.RelphiSkyStartupMode?.usesSignAspects?.()&&empty.hidden!==(visibleCount!==0))empty.hidden=visibleCount!==0;
    if(clear)clear.hidden=!(lockedState||rowLockedState);
    const relationshipIndexes=focusState?.kind==='aspect'?Array.from(filterKeep.matched):filterState?Array.from(filterKeep.matched):allRows.map(row=>String(row.dataset.relationIndex||'')).filter(Boolean);
    window.dispatchEvent(new CustomEvent('relphi:sky-foundation-filter-changed',{detail:{state:focusState?{...focusState,mode:placementPreview?'hover':lockedState?'selected':'hover'}:null,origin:lockedState&&selectionOrigin?{...selectionOrigin}:null,relationshipIndexes}}));
  }
  function distanceToSegment(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;if(!length)return Math.hypot(x-a.x,y-a.y);const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length)),px=a.x+t*dx,py=a.y+t*dy;return Math.hypot(x-px,y-py)}
  // The same eligibility rule governs native SVG hits, nearest-line fallback,
  // keyboard activation and virtual/mobile pointers. Hover is not a lock.
  function aspectInteractive(line){
    if(!line||line.hidden||line.classList.contains('sky-foundation-aspect-hit')||PERSISTENT_HIDDEN_CLASSES.some(name=>line.classList.contains(name)))return false;
    // A focus lock dims eligible lines; it never disables their activation.
    const style=getComputedStyle(line);
    return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0&&style.pointerEvents!=='none';
  }
  function nearestAspect(event){
    if(!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return null;
    let nearest=null,best=Infinity;
    document.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)').forEach(line=>{
      if(!aspectInteractive(line))return;
      const matrix=line.getScreenCTM(),svg=line.ownerSVGElement;if(!matrix||!svg?.createSVGPoint)return;
      const start=svg.createSVGPoint(),end=svg.createSVGPoint();start.x=Number(line.getAttribute('x1'));start.y=Number(line.getAttribute('y1'));end.x=Number(line.getAttribute('x2'));end.y=Number(line.getAttribute('y2'));
      const distance=distanceToSegment(event.clientX,event.clientY,start.matrixTransform(matrix),end.matrixTransform(matrix));if(distance<best){best=distance;nearest=line}
    });
    return best<=14?nearest:null;
  }
  function interactive(event){
    const root=document.getElementById('skyFoundationRoot');if(!root||angleGesture||event.target.closest?.('[data-learn-angle]'))return null;
    const node=event.target.closest?.('[data-interactive]');
    if(node&&root.contains(node)){
      // A struck SVG aspect already identifies its exact endpoints and
      // harmonic. Do not replace it with a geometrically nearby crossing line.
      if(node.dataset.interactive!=='aspect')return node;
      if(!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY)||event.type==='keydown')return aspectInteractive(node)?node:null;
      return nearestAspect(event);
    }
    const wheel=event.target.closest?.('#skyFoundationWheelMount .sky-foundation-wheel');
    if(wheel&&root.contains(event.target))return nearestAspect(event);
    return null;
  }
  // Card house rows are real hover targets, not synthetic SVG pointer events.
  // Click selection continues to use interactive(); the card owns its own click.
  function hoverTarget(event){
    return event.target.closest?.('.sky-card-hits-structure .sky-card-house-row[data-house-number]')||interactive(event);
  }
  function hoverSpec(node){
    if(node?.matches('.sky-card-house-row[data-house-number]')){
      const sky=node.closest('.sky-card-hits-structure')?.dataset.cardHitsStructureSlot;
      return normalizeExternalSpec({kind:'house',sky,value:node.dataset.houseNumber});
    }
    return specFrom(node);
  }
  function setHover(next){
    if(same(hoverState,next)||(!hoverState&&!next))return;
    rowHoverState=null;hoverState=next;applyState();
  }
  function clearableWhitespace(event){
    const root=document.getElementById('skyFoundationRoot'),target=event.target;if(!root?.contains(target))return false;
    if(target.closest?.('button,[role="button"],input,select,textarea,a,label,summary,details,.sky-foundation-relationship-row,#skySelectedRelationship,.sky-chart-filter-bar,.sky-foundation-relationships-heading'))return false;
    return !!target.closest?.('#skyFoundationWheelMount,#skyFoundationA,#skyFoundationB,#skyFoundationComparison');
  }
  function clearSelectionMarks(){document.querySelectorAll('.sky-foundation-relationship-row:not([data-configuration-aspect])[aria-current]').forEach(row=>row.removeAttribute('aria-current'));document.querySelectorAll('.sky-foundation-aspect[data-selected-relation]').forEach(line=>delete line.dataset.selectedRelation)}
  function clearFromWhitespace(){
    document.querySelector('.sky-wheel-sector-description')?.setAttribute('hidden','');
    lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;const root=document.getElementById('skyFoundationRoot');if(root)root.dataset.relationshipSelectionCleared='true';applyState();clearSelectionMarks();clearWheelTargets();window.RelphiInlineRelationship?.collapse?.();
    selectionClearObserver?.disconnect();selectionClearObserver=new MutationObserver(()=>{if(root?.dataset.relationshipSelectionCleared==='true')clearSelectionMarks();else{selectionClearObserver.disconnect();selectionClearObserver=null}});if(root)selectionClearObserver.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','data-selected-relation']});
    window.dispatchEvent(new CustomEvent('relphi:sky-foundation-clear-selection',{detail:{source:'white-space'}}));requestAnimationFrame(clearSelectionMarks)
  }
  let interactionReapplyQueued=false;
  function reapplyInteractionState(){
    if(interactionReapplyQueued)return;
    interactionReapplyQueued=true;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      interactionReapplyQueued=false;
      if(lockedState||hoverState||rowLockedState||rowHoverState)applyState();
    }));
  }
  function normalizeExternalSpec(spec){
    if(!spec||typeof spec!=='object')return null;
    const kind=String(spec.kind||'');
    if(kind==='placement'){
      const sky=String(spec.sky||'').toUpperCase(),value=String(spec.value||'');
      return(sky==='A'||sky==='B')&&value?{kind,sky,value}:null;
    }
    if(kind==='house'){
      const sky=String(spec.sky||'').toUpperCase(),value=Number(spec.value);
      return(sky==='A'||sky==='B')&&Number.isInteger(value)&&value>=1&&value<=12?{kind,sky,value}:null;
    }
    if(kind==='sign'){
      const value=Number(spec.value);
      return Number.isInteger(value)&&value>=0&&value<12?{kind,sky:null,value}:null;
    }
    return null;
  }
  function previewExternalWheel(spec){
    const next=normalizeExternalSpec(spec);if(!next||lockedState&&!wheelOnlyExternal)return false;
    wheelOnlyExternal=true;rowLockedState=null;rowHoverState=null;hoverState=next;applyState();return true;
  }
  function clearExternalWheelPreview(){
    if(!wheelOnlyExternal||lockedState)return false;
    hoverState=null;rowHoverState=null;applyState();wheelOnlyExternal=false;return true;
  }
  function toggleExternalWheel(spec){
    const next=normalizeExternalSpec(spec);if(!next)return false;
    wheelOnlyExternal=true;rowLockedState=null;rowHoverState=null;
    if(same(lockedState,next)){lockedState=null;selectionOrigin=null}
    else{lockedState=next;selectionOrigin=originFromExternal(spec,next)}
    hoverState=null;applyState();
    if(!lockedState)wheelOnlyExternal=false;
    return!!lockedState;
  }
  function clearExternalWheel(){
    if(!wheelOnlyExternal)return false;
    lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;applyState();wheelOnlyExternal=false;return true;
  }
  function cloneFocusValue(value){return value==null?null:JSON.parse(JSON.stringify(value))}
  function captureFocus(){return Object.freeze({
    lockedState:cloneFocusValue(lockedState),
    rowLockedState:cloneFocusValue(rowLockedState),
    selectionOrigin:cloneFocusValue(selectionOrigin),
    wheelOnlyExternal:!!wheelOnlyExternal
  })}
  function restoreFocus(snapshot){
    if(!snapshot||typeof snapshot!=='object')return false;
    lockedState=cloneFocusValue(snapshot.lockedState);
    rowLockedState=cloneFocusValue(snapshot.rowLockedState);
    selectionOrigin=cloneFocusValue(snapshot.selectionOrigin);
    hoverState=null;rowHoverState=null;wheelOnlyExternal=!!snapshot.wheelOnlyExternal;
    applyState();
    return!!(lockedState||rowLockedState);
  }
  function getSelectionOrigin(){return selectionOrigin?{...selectionOrigin}:null}
  function selectRelationshipRow(row){
    const next=rowWheelState(row);if(!next)return false;
    // A relationship drills into the selected placement without resetting its list.
    if(lockedState?.kind==='placement'&&!rowMatchesState(row,lockedState))return false;
    if(lockedState?.kind!=='placement')lockedState=null;
    hoverState=null;rowHoverState=null;rowLockedState=next;wheelOnlyExternal=false;
    if(!lockedState)selectionOrigin={source:'Relationships',kind:'aspect',sky:null,value:next.key};
    clearWheelTargets();applyState();return true;
  }
  function clearRelationshipRow(row){
    const next=rowWheelState(row);if(!next)return;
    const matchingWheel=lockedState?.kind==='aspect'&&lockedState.value===next.key;
    if(!matchingWheel&&!sameRowState(rowLockedState,next))return;
    if(matchingWheel)lockedState=null;
    rowLockedState=null;rowHoverState=null;hoverState=null;if(!lockedState)selectionOrigin=null;clearWheelTargets();applyState();
  }

  // The mobile pointer uses the same hit-testing, selection and isolation owner
  // as mouse and keyboard. Do not dispatch synthetic mouse/touch events:
  // those would collide with the wheel's gesture adapters.
  function virtualPointerTarget(clientX,clientY){
    if(!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
    const wheel=document.querySelector('#skyFoundationWheelMount > svg.sky-foundation-wheel');
    if(!wheel)return null;
    const target=document.elementsFromPoint(clientX,clientY).find(node=>wheel.contains(node));
    return target?interactive({target,clientX,clientY}):null;
  }
  function beginVirtualPointer(){
    wheelOnlyExternal=false;
    if(lockedState||rowLockedState){
      lockedState=null;rowLockedState=null;selectionOrigin=null;
      clearWheelTargets();
      window.RelphiInlineRelationship?.collapse?.();
    }
    rowHoverState=null;
    hoverState=null;
    applyState();
    return true;
  }
  function previewVirtualPointer(clientX,clientY){
    const node=virtualPointerTarget(clientX,clientY);
    const next=specFrom(node);
    if(lockedState)return null;
    if(!same(hoverState,next)){
      hoverState=next;
      rowHoverState=null;
      applyState();
      showSectorDescription(node,next);
    }
    return next?{...next}:null;
  }
  function commitVirtualPointer(clientX,clientY){
    const node=virtualPointerTarget(clientX,clientY);
    if(node){
      toggleInteractiveNode(node);
      return specFrom(node);
    }
    hoverState=null;
    applyState();
    showSectorDescription(null,null);
    return null;
  }
  function clearVirtualPointer(){
    if(lockedState)return;
    hoverState=null;
    rowHoverState=null;
    applyState();
    showSectorDescription(null,null);
  }

  window.RelphiSkyFoundationInteractions=Object.freeze({
    beginVirtualPointer,
    previewVirtualPointer,
    commitVirtualPointer,
    clearVirtualPointer,
    previewWheel:previewExternalWheel,
    clearWheelPreview:clearExternalWheelPreview,
    toggleWheel:toggleExternalWheel,
    clearWheel:clearExternalWheel,
    captureFocus,
    restoreFocus,
    getSelectionOrigin,
    selectRelationshipRow,
    clearRelationshipRow,
    learnSignContext,
    learnPairContext,
    // Read-only access to the same resolved geometry that produced the relationship rows.
    relationshipEndpoint(slot,id){
      const list=slot==='B'?current.listB:current.listA;
      const cusps=slot==='B'?current.cuspsB:current.cuspsA;
      const record=list.find(item=>item.id===id);
      if(!record)return null;
      const house=record.house;
      const cusp=house!=null?cusps[house-1]:null;
      const sun=list.find(item=>item.id==='sun');
      const asc=list.find(item=>item.id==='asc');
      const day=cusps.length===12&&sun&&asc?norm(sun.value-asc.value)>=180:null;
      return {longitude:record.value,sign:record.sign,house,cusp:Number.isFinite(cusp)?cusp:null,day};
    },
    syncLearnHouseRing(){
      schedule();
    }
  });
  // Wheel-to-Relationships navigation uses endpoint identity rather than a
  // transient list index, so A↔A, B↔B and A↔B survive sorting and filtering.
  function revealSelectedRelationship(spec,audible=false){
    if(spec?.kind!=='aspect')return;
    const target=String(spec.value||'');
    const locate=()=>[...document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row')]
      .find(row=>relationshipIdentity(row)===target);
    const row=locate();
    if(!row){
      // Intrasky and intersky tiles can finish rendering after the wheel click.
      // Retain the locked selection and resolve it on the next Relationships-ready event.
      return;
    }
    // A focus state must not remove the very tile being navigated to.
    if(!rowEligibleForWheel(row))return;
    if(audible)showResultsView('relationships');
    window.RelphiInlineRelationship?.expand?.(row,{audible});
    row.classList.add('is-wheel-target');
    row.setAttribute('aria-current','true');
    row.classList.add('is-selected');
    document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row').forEach(other=>{
      if(other!==row){other.classList.remove('is-wheel-target','is-selected');other.removeAttribute('aria-current')}
    });
    // The inline expansion controller owns visibility for both row and wheel activation.
  }
  function clearWheelTargets(){
    document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row.is-wheel-target').forEach(row=>{row.classList.remove('is-wheel-target');row.removeAttribute('aria-current')});
  }
  // Place the selected label in the unused corner outside the circular wheel,
  // not over the sign ring, house divisions, or existing glyphs.
  function showSectorDescription(node,spec){
    const wheel=document.querySelector('#skyFoundationWheelMount > .sky-foundation-wheel');
    if(!wheel)return;
    const mount=wheel.parentElement;
    if(!mount)return;
    let label=mount.querySelector(':scope > .sky-wheel-sector-description');
    if(!label){label=document.createElement('div');label.className='sky-wheel-sector-description';label.setAttribute('role','status');label.setAttribute('aria-live','polite');mount.appendChild(label)}
    if(!spec||!['house','sign','placement','aspect'].includes(spec.kind)){label.hidden=true;return}
    const vocab=window.RelphiSkyVocab?.describeFocus?.(spec.kind,spec.kind==='aspect'?node?.dataset?.aspect:spec.value)||
      (spec.kind==='sign'?{name:SIGN_NAMES[Number(spec.value)],description:'Explore this zodiac sign and its relationships.'}:
       spec.kind==='house'?{name:'House '+spec.value,description:'Explore this house of experience.'}:null);
    if(!vocab?.description){label.hidden=true;return}
    if(wheel.dataset.skyExperience==='learn'){const index=learnSignForState(spec),ctx=Number.isInteger(index)?learnSignContext(index):null;if(ctx)node=wheel.querySelector('[data-layer="a-houses"] [data-house="'+ctx.house+'"]')||node}
    const bbox=node?.getBoundingClientRect(),outer=wheel.getBoundingClientRect();
    // Four corner spaces outside the circular perimeter, determined by the
    // activated node position. Use the upper/lower and left/right half of wheel.
    const x=bbox?(bbox.left+bbox.right)/2:outer.left+outer.width/2;
    const y=bbox?(bbox.top+bbox.bottom)/2:outer.top+outer.height/2;
    label.dataset.corner=(y<outer.top+outer.height/2?'top':'bottom')+'-'+(x<outer.left+outer.width/2?'left':'right');
    label.replaceChildren();
    const heading=document.createElement('strong'),description=document.createElement('span');
    heading.textContent=vocab.name;
    description.textContent=vocab.description;
    label.append(heading,description);
    label.hidden=false;
  }
  // Every input method uses the same selection state transition. Touch invokes
  // it directly rather than dispatching a second click through unrelated
  // capture-phase listeners (which can retarget or consume that click).
  function toggleInteractiveNode(node){
    if(!node||(node.dataset.interactive==='aspect'&&!aspectInteractive(node)))return;
    wheelOnlyExternal=false;
    rowLockedState=null;rowHoverState=null;
    const next=specFrom(node);
    if(!next||next.kind==='aspect'&&!next.value)return;
    const configurations=window.RelphiAspectConfigurations;
    if(next.kind==='aspect'&&configurations?.selectFromWheel(node)){
      lockedState=null;selectionOrigin=null;hoverState=null;
      clearWheelTargets();window.RelphiInlineRelationship?.collapse?.();applyState();
      return;
    }
    if(next.kind!=='aspect')configurations?.clearWheelSelection();
    if(next?.kind==='aspect'&&window.RelphiSkyStartupMode?.readMode?.()==='learn')next.learnAnchor=learnSignForState(lockedState);
    if(same(lockedState,next)){lockedState=null;selectionOrigin=null}
    else{lockedState=next;selectionOrigin=originFromNode(node,next);if(next.kind==='sign'||next.kind==='house')playCoreTone(next)}
    hoverState=null;applyState();
    showSectorDescription(node,lockedState);
    if(lockedState?.kind==='aspect')revealSelectedRelationship(lockedState,true)
    else {
      clearWheelTargets();
      // Explicit selection changes close the previous tile; hover never does.
      window.RelphiInlineRelationship?.collapse?.();
    }
  }
  // One touch-to-click adapter owned by the foundation controller. Touch hover is
  // never selection state; one completed tap produces exactly one click.
  let touchGesture=null,ignoreNativeClickUntil=0,lastTouchPoint=null,lastMousePointerSelection=null;
  function touchInWheel(event){return !!event.target.closest?.('#skyFoundationWheelMount .sky-foundation-wheel')}
  let angleGesture=null;
  function moveLearnAngle(event){
    const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel'),matrix=wheel?.getScreenCTM();if(!matrix)return;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()),v=wheel.viewBox.baseVal;
    const degree=(Math.atan2(p.y-(v.y+v.height/2),p.x-(v.x+v.width/2))*180/Math.PI+540)%360;
    window.RelphiSkyStartupMode.setLearnGeometry({angle:angleGesture.kind,longitude:Math.round(degree*100)/100});
    const core=document.getElementById('skyFoundationLearnCore');if(core)syncLearnLab(core);
  }
  function beginTouch(event){
    // A new physical press cannot inherit a previous wheel drag.
    if(angleGesture?.id===event.pointerId)angleGesture=null;
    const handle=event.target.closest?.('#skyFoundationWheelMount [data-learn-angle]');
    if(handle&&window.RelphiSkyStartupMode.readMode()==='learn'){
      angleGesture={id:event.pointerId,kind:handle.dataset.learnAngle};
      handle.closest('svg')?.setPointerCapture?.(event.pointerId);
      event.stopImmediatePropagation();return;
    }
    // A fresh physical gesture invalidates any previous mouse-click receipt.
    if(event.pointerType==='mouse'){lastMousePointerSelection=null;return}
    if(!['touch','pen'].includes(event.pointerType)||!touchInWheel(event))return;
    touchGesture={id:event.pointerId,x:event.clientX,y:event.clientY,target:event.target,moved:false,priorLocked:cloneFocusValue(lockedState)};
    hoverState=null;rowHoverState=null;
  }
  function moveTouch(event){
    if(angleGesture?.id===event.pointerId){
      if(event.pointerType==='mouse'&&!(event.buttons&1)){angleGesture=null;return}
      moveLearnAngle(event);event.stopImmediatePropagation();return
    }
    if(!touchGesture||touchGesture.id!==event.pointerId)return;
    if(Math.hypot(event.clientX-touchGesture.x,event.clientY-touchGesture.y)>10)touchGesture.moved=true;
  }
  function finishTouch(event){
    if(angleGesture?.id===event.pointerId){angleGesture=null;ignoreNativeClickUntil=performance.now()+750;event.preventDefault();event.stopImmediatePropagation();return}
    if(!touchGesture||touchGesture.id!==event.pointerId)return;
    const gesture=touchGesture;touchGesture=null;
    ignoreNativeClickUntil=performance.now()+750;
    lastTouchPoint={x:event.clientX,y:event.clientY};
    if(gesture.moved)return;
    // A legacy handler can emit a click *inside the same pointerup dispatch*
    // before this listener executes. If it has already changed the foundation
    // lock, treat the gesture as handled. Toggling again would immediately undo
    // a successful tap (or reselect an aspect the user just toggled off).
    if(JSON.stringify(gesture.priorLocked)!==JSON.stringify(lockedState)){
      event.preventDefault();
      return;
    }
    const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel');
    if(!wheel)return;
    const original=gesture.target?.isConnected?gesture.target:null;
    const underFinger=document.elementFromPoint(event.clientX,event.clientY);
    // Browser touch target can be stale after a wheel redraw, collision-order
    // pass, or scroll layout update. Prefer the element physically under the
    // released finger instead of dispatching to an old placement that moved
    // over a house; fall back to the original only if hit testing cannot resolve.
    const target=underFinger&&wheel.contains(underFinger)?underFinger:
      original&&wheel.contains(original)?original:null;
    if(!target)return; // A removed wheel target must not become a blank-area clear.
    // Use the controller's one selection transition directly, not a fabricated
    // DOM click subject to competing capture handlers or double activation.
    const node=interactive({target,clientX:event.clientX,clientY:event.clientY});
    if(node)toggleInteractiveNode(node);
    else if(clearableWhitespace({target}))clearFromWhitespace();
    event.preventDefault();
  }
  function cancelTouch(event){if(angleGesture?.id===event.pointerId)angleGesture=null;if(touchGesture?.id===event.pointerId)touchGesture=null}
  // Sound consumes the same relationship eligibility/endpoint computation as the wheel.
  function syncCoreSound(){const sound=document.querySelector('#skyFoundationLearnCore [data-core-sound]'),enabled=!!window.RelphiSkyCoreTones?.enabled;if(sound){sound.setAttribute('aria-pressed',String(enabled));sound.textContent=enabled?'Sound on':'Enable sound';sound.title=enabled?'Mute geometry-derived tones':'Enable geometry-derived tones'}}
  function playCoreTone(spec){
    if(!spec||window.RelphiSkyStartupMode?.readMode?.()!=='learn')return;
    const sign=learnSignForState(spec);
    if(!Number.isInteger(sign)||sign<0||sign>11)return;
    window.RelphiSkyCoreTones?.play(sign,keepSets({kind:'sign',sky:null,value:sign}).signs,true,true).then(syncCoreSound);
  }
  function bind(){
    const root=document.getElementById('skyFoundationRoot');if(!root||root.dataset.foundationInteractionsV2Bound==='true')return;root.dataset.foundationInteractionsV2Bound='true';
    // Capture wheel gestures at document level: foreground placements,
    // progressive-disclosure handlers and tap hit overlays may stop bubbling
    // before pointerup reaches the wheel root. The gesture begins only inside
    // this wheel, so unrelated document touches remain completely untouched.
    document.addEventListener('pointerdown',beginTouch,{capture:true,passive:true});
    document.addEventListener('pointermove',moveTouch,{capture:true,passive:true});
    document.addEventListener('pointerup',finishTouch,{capture:true,passive:false});
    // Real browser traces show Moon B pointerdown/pointerup but NO subsequent
    // click when a wheel update replaces the SVG target during the gesture.
    // Commit mouse selection on pointerup, before that click can disappear.
    document.addEventListener('pointerup',event=>{
      if(event.pointerType!=='mouse'||event.button!==0)return;
      const target=event.target;
      const onWheel=target.closest?.('#skyFoundationWheelMount .sky-foundation-wheel');
      const onLedger=target.closest?.('#skyFoundationA .sky-foundation-row[data-interactive="placement"],#skyFoundationB .sky-foundation-row[data-interactive="placement"]');
      if(!onWheel&&!onLedger)return;
      const node=interactive(event);
      if(node){
        // Record the committed gesture before selection can redraw its target.
        lastMousePointerSelection={at:performance.now()};
        toggleInteractiveNode(node);
      }
    },{capture:true,passive:true});
    document.addEventListener('pointercancel',cancelTouch,{capture:true});
    // Compatibility clicks may be retargeted to the wheel/root after a
    // redraw, not to the original SVG element. Suppress the trusted native
    // follow-up and other legacy synthetic clicks targeting the wheel: a
    // competing pointerup handler was observed dispatching an untrusted click
    // after our touch handler already committed selection. Suppress both kinds
    // of duplicate click, without blocking interactions outside the wheel.
    document.addEventListener('click',event=>{
      if(performance.now()<ignoreNativeClickUntil&&touchInWheel(event)){
        event.preventDefault();event.stopImmediatePropagation();
      }
    },true);
    root.addEventListener('pointerover',event=>{
      if(event.pointerType==='touch'||event.pointerType==='pen'||(event.pointerType==='mouse'&&performance.now()<ignoreNativeClickUntil))return;
      wheelOnlyExternal=false;
      const ruler=event.target.closest?.('#skyFoundationLearnCore button[data-core-ruler]');
      if(ruler){if(ruler.contains(event.relatedTarget))return;const next={kind:'ruler',sky:null,value:ruler.dataset.coreRuler};if(!same(hoverState,next)){hoverState=next;applyState()}return}
      const row=event.target.closest?.('.sky-foundation-relationship-row[data-relation-index]');
      if(row)return;
      const node=hoverTarget(event);if(!node||node.contains(event.relatedTarget))return;
      setHover(hoverSpec(node))
    });
    root.addEventListener('pointermove',event=>{if(event.pointerType==='touch'||event.pointerType==='pen')return;if(!event.target.closest?.('#skyFoundationWheelMount'))return;const direct=event.target.closest?.('[data-interactive]:not([data-interactive="aspect"])');if(direct){setHover(hoverSpec(direct));return}setHover(specFrom(nearestAspect(event)))});
    root.addEventListener('pointerout',event=>{
      if(event.pointerType==='touch'||event.pointerType==='pen')return;
      const ruler=event.target.closest?.('#skyFoundationLearnCore button[data-core-ruler]');
      if(ruler){if(!ruler.contains(event.relatedTarget)&&hoverState?.kind==='ruler'&&hoverState.value===ruler.dataset.coreRuler){hoverState=null;applyState()}return}
      const row=event.target.closest?.('.sky-foundation-relationship-row[data-relation-index]');
      if(row)return;
      const mount=event.target.closest?.('#skyFoundationWheelMount');
      if(mount&&!mount.contains(event.relatedTarget)){setHover(null);return}
      const node=hoverTarget(event);if(!node||node.contains(event.relatedTarget))return;
      const nextNode=event.relatedTarget?.closest?.('[data-interactive]');
      if(mount&&nextNode&&mount.contains(nextNode)){setHover(hoverSpec(nextNode));return}
      setHover(null)
    });
    root.addEventListener('focusin',event=>{
      const row=event.target.closest?.('.sky-foundation-relationship-row[data-relation-index]');
      if(row)return;
      const node=hoverTarget(event);if(!node||!event.target.matches(':focus-visible'))return;setHover(hoverSpec(node))
    });
    root.addEventListener('focusout',event=>{
      const row=event.target.closest?.('.sky-foundation-relationship-row[data-relation-index]');
      if(row)return;
      const node=hoverTarget(event);if(!node||node.contains(event.relatedTarget))return;setHover(null)
    });
    // Own actual wheel click selection in capture phase. Other legacy
    // bubbling handlers must not interpret this same click as a hover reset.
    root.addEventListener('click',event=>{
      if(event.defaultPrevented||performance.now()<ignoreNativeClickUntil)return;
      // Both SVG placements and Sky A/B placement ledger rows are selection surfaces.
      // Previously capture ownership covered only the SVG wheel; ledger clicks
      // could be consumed by other handlers and leave a hover-only highlight.
      const onWheel=!!event.target.closest?.('#skyFoundationWheelMount .sky-foundation-wheel');
      const onLedger=!!event.target.closest?.('#skyFoundationA .sky-foundation-row[data-interactive="placement"],#skyFoundationB .sky-foundation-row[data-interactive="placement"]');
      if(!onWheel&&!onLedger)return;
      // The compatibility click may be retargeted after pointerup redraws the
      // wheel, including onto whitespace or another line. Consume that same
      // physical gesture before hit testing again; the next pointerdown resets it.
      const duplicate=event.detail>0&&lastMousePointerSelection&&performance.now()-lastMousePointerSelection.at<750;
      lastMousePointerSelection=null;
      if(duplicate){event.preventDefault();event.stopImmediatePropagation();return}
      const node=interactive(event);
      if(!node)return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleInteractiveNode(node);
    },true);
    root.addEventListener('click',event=>{
      wheelOnlyExternal=false;
      const core=event.target.closest?.('#skyFoundationLearnCore');
      if(core){
        const sound=event.target.closest('[data-core-sound]');
        if(sound){window.RelphiSkyCoreTones.toggle().then(syncCoreSound);return}
        const house=event.target.closest('[data-core-select-house]');if(house){toggleInteractiveNode(house);return}
        const tab=event.target.closest('button[data-core-tab]'),ruler=event.target.closest('[data-core-ruler]'),sign=event.target.closest('[data-core-select-sign]'),clear=event.target.closest('[data-core-clear-ruler]');
        if(tab){window.RelphiSkyCoreTones?.stop();const next=tab.dataset.coreTab;if(next==='houses'||next==='signs')core.dataset.coreZodiacTab=next;core.dataset.coreActiveTab=next==='zodiac'?(core.dataset.coreZodiacTab||'houses'):next;updateLearnCore(lockedState);return}
        if(sign){toggleInteractiveNode(sign);return}
        if(ruler||clear){const next=clear?null:ruler?{kind:'ruler',sky:null,value:ruler.dataset.coreRuler}:{kind:'sign',sky:null,value:Number(sign.dataset.coreSelectSign)};
          lockedState=same(lockedState,next)?null:next;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=lockedState?{source:'Sky Card Core',...lockedState}:null;
          clearWheelTargets();window.RelphiInlineRelationship?.collapse?.();applyState();}
        return;
      }
      const row=event.target.closest?.('.sky-foundation-relationship-row[data-relation-index]');
      if(row)return;
      const node=interactive(event);if(node){event.preventDefault();toggleInteractiveNode(node);return}if(clearableWhitespace(event))clearFromWhitespace()
    });
    root.addEventListener('keydown',event=>{wheelOnlyExternal=false;if(event.key==='Escape'){clearFromWhitespace();return}if(event.target.closest('.sky-foundation-relationship-row'))return;if(!['Enter',' '].includes(event.key))return;const node=interactive(event);if(!node)return;event.preventDefault();toggleInteractiveNode(node)});
  }
  async function refresh(){
    // Relationship annotations read the committed sky and never replace the draft editor.
    refreshQueued=false;const root=document.getElementById('skyFoundationRoot'),wheel=document.querySelector('#skyFoundationWheelMount > .sky-foundation-wheel');if(!root||!wheel||root.getAttribute('aria-busy')!=='false'||!HARMONIC)return;ensurePanel();
    const isLearn=wheel.dataset.skyExperience==='learn';
    const preparedA=isLearn?{list:[],houseCusps:learnCusps()}:prepare(read(KEYS.A),'A'),preparedB=isLearn?{list:[],houseCusps:[]}:prepare(read(KEYS.B),'B'),relations=isLearn?templateRelationships():relationships(preparedA.list,preparedB.list),nextSignature=relationshipSignature(relations);current={listA:preparedA.list,listB:preparedB.list,relations,cuspsA:preparedA.houseCusps,cuspsB:preparedB.houseCusps};
    annotateHouseLayer('a-houses','A');annotateHouseLayer('b-houses','B');annotateSigns();annotatePlacements(current.listA,current.listB);annotateAspects(relations);annotateLedger('A',current.listA);annotateLedger('B',current.listB);
    if(!isLearn&&(!preparedA.list.length||!preparedB.list.length)){
      // In either single-sky state the intrasky renderer owns the remaining
      // A↔A or B↔B rows. Remove only orphaned intersky rows.
      const list=document.getElementById('skyFoundationRelationshipList');
      list?.querySelectorAll(':scope > .sky-foundation-relationship-row[data-relationship-mode="A-B"]')
        .forEach(row=>row.remove());
      renderedRelationshipSignature='';
    }else if(renderedRelationshipSignature!==nextSignature||!relationshipRowsIntact(relations)){
      await renderRows(relations);renderedRelationshipSignature=nextSignature;
    }
    bind();
    // Consume incoming placement focus exactly once, after canonical records
    // exist. Normal interaction state continues to own filtering and isolation.
    if(!isLearn&&preparedA.list.length){
      const requested=window.RelphiSkyStartupMode?.takeConnectorFocus?.();
      const entry=requested?canonical(requested,{name:requested}):null;
      if(entry&&current.listA.some(record=>record.id===entry.id)){
        const node=[...document.querySelectorAll('#skyFoundationA .sky-foundation-row[data-interactive="placement"]')].find(row=>row.dataset.placement===entry.id);
        if(node){toggleInteractiveNode(node);showResultsView('relationships')}
        else{lockedState={kind:'placement',sky:'A',value:entry.id};selectionOrigin=originFromExternal({source:'Book of Symbols'},lockedState);wheelOnlyExternal=false;showResultsView('relationships')}
      }
    }
    applyState();
    if(lockedState?.kind==='aspect')requestAnimationFrame(()=>revealSelectedRelationship(lockedState));
    window.dispatchEvent(new Event('relphi:sky-foundation-interactions-ready'));
  }
  function schedule(){if(refreshQueued)return;refreshQueued=true;requestAnimationFrame(refresh)}
  function start(){
    window.addEventListener('relphi:sky-foundation-ready',schedule);
    window.addEventListener('relphi:sky-learn-relationship-mode-changed',()=>{lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;wheelOnlyExternal=false;clearSelectionMarks();window.RelphiInlineRelationship?.collapse?.()});
    window.addEventListener('relphi:sky-experience-changed',()=>{window.RelphiSkyCoreTones?.stop();lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;wheelOnlyExternal=false;window.RelphiInlineRelationship?.collapse?.();applyState();});
    window.addEventListener('relphi:sky-b-removed',()=>{lockedState=null;hoverState=null;rowLockedState=null;rowHoverState=null;selectionOrigin=null;wheelOnlyExternal=false;window.RelphiInlineRelationship?.collapse?.();applyState();schedule()});
    window.addEventListener('relphi:sky-orb-limit-changed',schedule);
    [
      'relphi:sky-aspect-multiselect-changed',
      'relphi:sky-placement-multiselect-changed',
      'relphi:sky-house-multiselect-changed',
      'relphi:sky-zodiac-filter-changed',
      'relphi:sky-harmonic-window-visibility-changed'
    ].forEach(name=>window.addEventListener(name,reapplyInteractionState));
    if(document.getElementById('skyFoundationRoot')?.getAttribute('aria-busy')==='false')schedule()
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
