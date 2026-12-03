// Hybrid local-time control for Sky Chart Where and When.
// Canonical local time preserves HH:MM versus HH:MM:SS; omitted seconds are not zero.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyTimeControlV4)return;
  window.__relphiSkyTimeControlV1=true;
  window.__relphiSkyTimeControlV2=true;
  window.__relphiSkyTimeControlV3=true;
  window.__relphiSkyTimeControlV4=true;

  const TIME_SELECTOR='.sky-where-when-editor [data-ww-field="time"]';
  let observer=null;

  const pad=value=>String(value).padStart(2,'0');
  function parseCanonical(value){
    const match=String(value||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if(!match)return{hour:'',minute:'',second:'',period:''};
    const hour24=Number(match[1]),minute=Number(match[2]),second=match[3]===undefined?'':match[3];
    if(!Number.isInteger(hour24)||hour24<0||hour24>23||!Number.isInteger(minute)||minute<0||minute>59||(second!==''&&Number(second)>59))return{hour:'',minute:'',second:'',period:''};
    return{hour:String(hour24%12||12),minute:pad(minute),second,period:hour24>=12?'PM':'AM'};
  }
  function toCanonical(state){
    const hour=Number(state.hour),minute=Number(state.minute);
    if(!Number.isInteger(hour)||hour<1||hour>12||!Number.isInteger(minute)||minute<0||minute>59||!['AM','PM'].includes(state.period))return'';
    let hour24=hour%12;
    if(state.period==='PM')hour24+=12;
    return`${pad(hour24)}:${pad(minute)}${state.second!==''&&state.second!=null?':'+pad(state.second):''}`;
  }
  function stateFor(control){return{hour:control.dataset.hour||'',minute:control.dataset.minute||'',second:control.dataset.second||'',period:control.dataset.period||''}}
  function setState(control,state){control.dataset.hour=state.hour||'';control.dataset.minute=state.minute||'';control.dataset.second=state.second||'';control.dataset.period=state.period||''}
  function displayTime(state){return toCanonical(state)?`${state.hour}:${pad(state.minute)}${state.second!==''&&state.second!=null?':'+pad(state.second):''} ${state.period==='AM'?'a.m.':'p.m.'}`:''}

  function parseTypedTime(raw,currentState){
    const text=String(raw||'').trim().toUpperCase().replace(/\./g,'').replace(/\s+/g,' ');
    if(!text)return null;

    let match=text.match(/^(\d{1,2})\s*:\s*(\d{1,2})(?:\s*:\s*(\d{1,2}))?\s*([AP])?\s*M?$/);
    if(match){
      const hour=Number(match[1]),minute=Number(match[2]),second=match[3]===undefined?'':pad(Number(match[3])),period=match[4]?`${match[4]}M`:'';
      if(!Number.isInteger(minute)||minute<0||minute>59||(second!==''&&Number(second)>59))return null;
      if(period){
        if(hour<1||hour>12)return null;
        return{hour:String(hour),minute:pad(minute),second,period};
      }
      if(hour>=0&&hour<=23)return parseCanonical(`${pad(hour)}:${pad(minute)}${second!==''?':'+second:''}`);
      return null;
    }

    match=text.match(/^(\d{1,2})\s*([AP])\s*M?$/);
    if(match){
      const hour=Number(match[1]);
      if(hour<1||hour>12)return null;
      return{hour:String(hour),minute:'00',period:`${match[2]}M`};
    }

    match=text.match(/^(\d{1,2})(\d{2})\s*([AP])\s*M?$/);
    if(match){
      const hour=Number(match[1]),minute=Number(match[2]);
      if(hour<1||hour>12||minute<0||minute>59)return null;
      return{hour:String(hour),minute:pad(minute),period:`${match[3]}M`};
    }

    match=text.match(/^(\d{1,2})$/);
    if(match&&currentState?.period){
      const hour=Number(match[1]);
      if(hour>=1&&hour<=12)return{hour:String(hour),minute:currentState.minute||'00',period:currentState.period};
    }
    return null;
  }

  function syncVisual(control,{preserveEntry=false}={}){
    const state=stateFor(control);
    const entry=control.querySelector('[data-sky-time-entry]');
    if(entry&&!preserveEntry)entry.value=displayTime(state);
    control.querySelectorAll('[data-sky-time-hour]').forEach(button=>{
      const active=button.dataset.skyTimeHour===state.hour;
      button.classList.toggle('is-selected',active);
      button.setAttribute('aria-selected',active?'true':'false');
    });
    control.querySelectorAll('[data-sky-time-minute]').forEach(button=>{
      const active=button.dataset.skyTimeMinute===state.minute;
      button.classList.toggle('is-selected',active);
      button.setAttribute('aria-selected',active?'true':'false');
    });
    control.querySelectorAll('[data-sky-time-second]').forEach(button=>{
      const active=button.dataset.skyTimeSecond===state.second;
      button.classList.toggle('is-selected',active);
      button.setAttribute('aria-selected',String(active));
    });
    control.querySelectorAll('[data-sky-time-period]').forEach(button=>{
      const active=button.dataset.skyTimePeriod===state.period;
      button.classList.toggle('is-selected',active);
      button.setAttribute('aria-selected',active?'true':'false');
    });
  }
  function commit(control){
    const input=control.__canonicalInput;
    if(!input)return false;
    const canonical=toCanonical(stateFor(control));
    if(!canonical)return false;
    if(input.value!==canonical){
      input.value=canonical;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    syncVisual(control);
    return true;
  }
  function commitTyped(control){
    const entry=control.querySelector('[data-sky-time-entry]');
    if(!entry)return false;
    const parsed=parseTypedTime(entry.value,stateFor(control));
    entry.classList.toggle('is-invalid',!parsed);
    entry.setAttribute('aria-invalid',parsed?'false':'true');
    if(!parsed){entry.setCustomValidity('Enter a valid time. Seconds may be omitted.');return false;}
    entry.setCustomValidity('');
    setState(control,parsed);
    commit(control);
    entry.classList.remove('is-invalid');
    entry.setAttribute('aria-invalid','false');
    return true;
  }

  function selectedButton(control,kind){
    const state=stateFor(control),value=state[kind];
    return control.querySelector(`[data-sky-time-${kind}="${CSS.escape(value||'')}"]`);
  }
  function centerSelection(control,kind){
    selectedButton(control,kind)?.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
  }
  function open(control){
    document.querySelectorAll('.sky-time-control.is-open').forEach(other=>{if(other!==control)close(other)});
    control.classList.add('is-open');
    control.querySelector('[data-sky-time-toggle]')?.setAttribute('aria-expanded','true');
    control.querySelector('[data-sky-time-panel]')?.removeAttribute('hidden');
    requestAnimationFrame(()=>{
      centerSelection(control,'hour');
      centerSelection(control,'minute');
      centerSelection(control,'second');
    });
  }
  function close(control){
    if(!control)return;
    control.classList.remove('is-open');
    control.querySelector('[data-sky-time-toggle]')?.setAttribute('aria-expanded','false');
    control.querySelector('[data-sky-time-panel]')?.setAttribute('hidden','');
  }
  function syncDisabled(control){
    const input=control?.__canonicalInput;if(!input)return;
    const disabled=input.disabled===true;
    control.classList.toggle('is-disabled',disabled);
    control.setAttribute('aria-disabled',disabled?'true':'false');
    const entry=control.querySelector('[data-sky-time-entry]'),toggle=control.querySelector('[data-sky-time-toggle]');
    if(entry)entry.disabled=disabled;
    if(toggle)toggle.disabled=disabled;
    if(disabled)close(control);
  }
  function syncFromCanonical(input){
    const control=input.__skyTimeControl;
    if(!control)return;
    setState(control,parseCanonical(input.value));
    syncVisual(control);
    syncDisabled(control);
  }

  function enhance(input){
    if(!(input instanceof HTMLInputElement)||input.dataset.skyTimeEnhanced==='true')return;
    input.dataset.skyTimeEnhanced='true';
    input.type='hidden';
    input.hidden=true;
    input.setAttribute('aria-hidden','true');

    const initial=parseCanonical(input.value);
    const control=document.createElement('div');
    control.className='sky-time-control';
    control.__canonicalInput=input;
    input.__skyTimeControl=control;
    setState(control,initial);

    const hours=Array.from({length:12},(_,index)=>String(index+1))
      .map(hour=>`<button type="button" class="sky-time-list-option" data-sky-time-hour="${hour}" role="option" aria-selected="false">${hour}</button>`).join('');
    const minutes=Array.from({length:60},(_,index)=>pad(index))
      .map(minute=>`<button type="button" class="sky-time-list-option" data-sky-time-minute="${minute}" role="option" aria-selected="false">${minute}</button>`).join('');

    const seconds='<button type="button" class="sky-time-list-option" data-sky-time-second="" role="option" aria-label="Seconds unspecified" aria-selected="false">—</button>'+Array.from({length:60},(_,index)=>pad(index)).map(second=>`<button type="button" class="sky-time-list-option" data-sky-time-second="${second}" role="option" aria-selected="false">${second}</button>`).join('');
    control.innerHTML=`
      <div class="sky-time-entry-shell">
        <input class="sky-time-entry" type="text" inputmode="text" autocomplete="off" spellcheck="false" data-sky-time-entry aria-label="Local time. Type a time such as 8:15 p.m. or 8:15:37 p.m. Seconds are optional." placeholder="8:15 p.m.">
        <button type="button" class="sky-time-toggle" data-sky-time-toggle aria-haspopup="dialog" aria-expanded="false" aria-label="Open time picker"><i aria-hidden="true"></i></button>
      </div>
      <div class="sky-time-panel" data-sky-time-panel role="dialog" aria-label="Choose local time" hidden>
        <div class="sky-time-wheel-column" data-kind="hour">
          <span class="sky-time-column-label">Hour</span>
          <div class="sky-time-scroll-list" data-sky-time-list="hour" role="listbox" aria-label="Hour">${hours}</div>
        </div>
        <div class="sky-time-wheel-column" data-kind="minute">
          <span class="sky-time-column-label">Minute</span>
          <div class="sky-time-scroll-list" data-sky-time-list="minute" role="listbox" aria-label="Minute">${minutes}</div>
        </div>
        <div class="sky-time-wheel-column" data-kind="second">
          <span class="sky-time-column-label">Second</span>
          <div class="sky-time-scroll-list" data-sky-time-list="second" role="listbox" aria-label="Second (optional)">${seconds}</div>
        </div>
        <div class="sky-time-wheel-column sky-time-period-column" data-kind="period">
          <span class="sky-time-column-label">Period</span>
          <div class="sky-time-period-list" role="listbox" aria-label="AM or PM">
            <button type="button" class="sky-time-list-option" data-sky-time-period="AM" role="option" aria-selected="false">AM</button>
            <button type="button" class="sky-time-list-option" data-sky-time-period="PM" role="option" aria-selected="false">PM</button>
          </div>
        </div>
      </div>`;
    input.insertAdjacentElement('afterend',control);
    syncVisual(control);
    syncDisabled(control);
  }
  function enhanceAll(){document.querySelectorAll(TIME_SELECTOR).forEach(enhance)}

  document.addEventListener('click',event=>{
    const toggle=event.target.closest?.('[data-sky-time-toggle]');
    if(toggle){
      event.preventDefault();
      const control=toggle.closest('.sky-time-control');
      if(control?.classList.contains('is-open'))close(control);else if(control)open(control);
      return;
    }
    const hour=event.target.closest?.('[data-sky-time-hour]');
    if(hour){
      event.preventDefault();
      const control=hour.closest('.sky-time-control'),state=stateFor(control);
      state.hour=hour.dataset.skyTimeHour;
      setState(control,state);commit(control);syncVisual(control);
      return;
    }
    const minute=event.target.closest?.('[data-sky-time-minute]');
    if(minute){
      event.preventDefault();
      const control=minute.closest('.sky-time-control'),state=stateFor(control);
      state.minute=minute.dataset.skyTimeMinute;
      setState(control,state);commit(control);syncVisual(control);
      return;
    }
    const second=event.target.closest?.('[data-sky-time-second]');
    if(second){
      event.preventDefault();
      const control=second.closest('.sky-time-control'),state=stateFor(control);
      state.second=second.dataset.skyTimeSecond;
      setState(control,state);commit(control);syncVisual(control);
      return;
    }
    const period=event.target.closest?.('[data-sky-time-period]');
    if(period){
      event.preventDefault();
      const control=period.closest('.sky-time-control'),state=stateFor(control);
      state.period=period.dataset.skyTimePeriod;
      setState(control,state);commit(control);syncVisual(control);
      return;
    }
    document.querySelectorAll('.sky-time-control.is-open').forEach(control=>{if(!control.contains(event.target))close(control)});
    if(event.target.closest?.('[data-ww-action="apply-inference"]'))requestAnimationFrame(()=>document.querySelectorAll(TIME_SELECTOR).forEach(syncFromCanonical));
  },true);

  document.addEventListener('change',event=>{const canonical=event.target.closest?.(TIME_SELECTOR);if(canonical)syncFromCanonical(canonical)},true);
  document.addEventListener('input',event=>{
    const entry=event.target.closest?.('[data-sky-time-entry]');
    if(!entry)return;
    entry.classList.remove('is-invalid');
    entry.setAttribute('aria-invalid','false');
    entry.setCustomValidity('');
  },true);

  document.addEventListener('blur',event=>{
    const entry=event.target.closest?.('[data-sky-time-entry]');
    if(!entry)return;
    const control=entry.closest('.sky-time-control');
    commitTyped(control);
  },true);

  document.addEventListener('keydown',event=>{
    const control=event.target.closest?.('.sky-time-control');
    if(!control)return;
    if(event.key==='Escape'){
      event.preventDefault();
      event.target.setCustomValidity?.('');
      syncVisual(control);
      close(control);
      control.querySelector('[data-sky-time-entry]')?.focus({preventScroll:true});
      return;
    }
    if(event.key==='Enter'&&event.target.matches?.('[data-sky-time-entry]')){
      event.preventDefault();
      if(commitTyped(control))close(control);
    }
  },true);

  function start(){
    enhanceAll();
    const root=document.getElementById('skyFoundationRoot')||document.body;
    observer=new MutationObserver(records=>{
      if(records.some(record=>record.addedNodes.length))requestAnimationFrame(enhanceAll);
      records.forEach(record=>{if(record.type==='attributes'&&record.attributeName==='disabled'&&record.target.matches?.(TIME_SELECTOR))syncDisabled(record.target.__skyTimeControl)});
    });
    observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
  }
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();