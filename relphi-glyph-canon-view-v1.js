// The Master Glyph List is the sole gallery consumer of the canonical registry.
// Exact-revision review mounts the same gallery, never a second set of glyphs.
(function(){
'use strict';
const query=new URLSearchParams(location.search);
const galleryMarkup=`<h1>Master <span class="red">Glyph List</span></h1>
  <p class="ug-note">These are the canonical black glyph masters. Consuming tools may recolor the same geometry for any sky or interface. The uncircled view preserves the exact dimensions, fitting, centering, padding, scale, and margins of the circled masters; only the circle is hidden.</p>
  <section class="ug-panel" aria-label="Canonical master glyph list">
    <div class="ug-controls" role="group" aria-label="Circle presentation">
      <button type="button" data-circle="true" aria-pressed="true">With circles</button>
      <button type="button" data-circle="false" aria-pressed="false">Without circles</button>
    </div>
    <p id="ugStatus" class="ug-status" aria-live="polite">Loading canonical masters…</p>
    <div id="ugGrid" class="ug-grid"></div>
  </section>`;
function mount(root){
  if(!root||root.dataset.canonMounted)return;
  root.dataset.canonMounted='true';root.innerHTML=galleryMarkup;
  const grid=root.querySelector('#ugGrid'),status=root.querySelector('#ugStatus'),color='#111111';
  let showCircle=true;
  async function render(){
    grid.replaceChildren();
    const jobs=window.RelphiGlyphRegistry.entries.map(entry=>{
      const card=document.createElement('article');card.className='ug-card';card.id=entry.id;card.dataset.canonIdentity=entry.id;
      const stage=document.createElement('div');stage.className='ug-stage';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','-32 -32 64 64');svg.setAttribute('aria-label',entry.name);stage.appendChild(svg);
      const name=document.createElement('div');name.className='ug-name';name.textContent=entry.name;
      const id=document.createElement('div');id.className='ug-id';id.textContent=entry.id;
      card.append(stage,name,id);grid.appendChild(card);
      const bubble=window.RelphiGlyphComponent.createBubble(svg,entry.id,{radius:19,padding:1,color});
      bubble.circle.style.opacity=showCircle?'1':'0';
      bubble.circle.setAttribute('aria-hidden','true');
      return bubble.ready;
    });
    const results=await Promise.allSettled(jobs);
    const failed=results.filter(result=>result.status==='rejected').length;
    status.textContent=failed?`${results.length-failed} masters loaded; ${failed} failed.`:`${results.length} canonical glyph masters loaded.`;
  }
  root.querySelectorAll('[data-circle]').forEach(button=>button.addEventListener('click',()=>{
    showCircle=button.dataset.circle==='true';
    root.querySelectorAll('[data-circle]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    render();
  }));
  render().then(()=>{
    const target=root.dataset.canonAnchor||location.hash.slice(1);
    if(target)document.getElementById(target)?.scrollIntoView({block:'center'});
  });
}
function start(){
  const native=document.querySelector('[data-relphi-glyph-canon]');
  if(native){mount(native);return}
  if(query.get('view')!=='glyph-canon')return;
  const ref=query.get('ref')||'';
  // Only the existing commit-specific preview may show this review route.
  if(!/^[0-9a-f]{40}$/i.test(ref)||!location.pathname.endsWith('/sky-chart-preview/sky-chart.html'))return;
  const dialog=document.createElement('dialog');dialog.className='ug-review';dialog.setAttribute('aria-label','Master Glyph List');
  const header=document.createElement('header');header.className='ug-review-header';
  const back=document.createElement('a'),url=new URL(location.href);url.searchParams.delete('view');url.hash='';
  back.href=url.href;back.textContent='Return to Sky Chart';
  const revision=document.createElement('code');revision.textContent='Exact revision · '+ref.slice(0,12);
  header.append(back,revision);
  // Separate document context preserves native gallery CSS, metrics and cache.
  // Reuse the preview loader's exact dependency URLs rather than fetch a second
  // glyph registry or run a separate gallery renderer.
  const frame=document.createElement('iframe');frame.title='Canonical master glyph list';
  const nameOf=(source)=>String(source||'').split('?')[0].split('/').pop();
  const scriptFor=name=>[...document.scripts].find(node=>nameOf(node.dataset.previewJs||node.getAttribute('src'))===name);
  const styleFor=name=>[...document.querySelectorAll('style[data-preview-css],link[rel=stylesheet]')].find(node=>nameOf(node.dataset.previewCss||node.getAttribute('href'))===name);
  const scripts=['relphi-glyph-registry-v1.js','relphi-glyph-component-v1.js','relphi-glyph-source-integrity-v1.js','relphi-glyph-canon-view-v1.js'].map(name=>scriptFor(name));
  const styles=['style.css','relphi-glyph-canon-v1.css'].map(name=>styleFor(name));
  if(scripts.some(node=>!node)||styles.some(node=>!node))throw new Error('Exact canon dependencies unavailable');
  const doc=document.implementation.createHTMLDocument('Master Glyph List · Oracle of Relphi');
  const base=doc.createElement('base');base.href='https://raw.githubusercontent.com/blissonature/oracleofrelphi/'+ref+'/';doc.head.prepend(base);
  const meta=doc.createElement('meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';doc.head.append(meta);
  for(const node of styles){
    const copy=doc.importNode(node,true);if(node.tagName==='LINK')copy.href=node.href;doc.head.append(copy);
  }
  const root=doc.createElement('main');root.className='ug-page';root.dataset.relphiGlyphCanon='true';root.dataset.canonAnchor=location.hash.slice(1);doc.body.append(root);
  for(const node of scripts){const script=doc.createElement('script');script.src=node.src;doc.body.append(script)}
  frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;
  dialog.append(header,frame);document.body.append(dialog);dialog.showModal();
  dialog.addEventListener('cancel',event=>{event.preventDefault();location.assign(url.href)});
  document.title='Master Glyph List · Oracle of Relphi';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
