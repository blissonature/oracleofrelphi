  (async function(){
    'use strict';
    const status=document.getElementById('previewStatus');
    const ref=new URLSearchParams(location.search).get('ref')||'';
    if(!/^[0-9a-f]{40}$/i.test(ref)){
      status.textContent='This preview needs an exact forty-character commit SHA in ?ref=.';
      return;
    }
    const rawBase=`https://raw.githubusercontent.com/blissonature/oracleofrelphi/${ref}/`;
    const assetBase=`https://cdn.statically.io/gh/blissonature/oracleofrelphi@${ref}/`;
    try{
      const entry=location.pathname.endsWith('/drawing-board.html')||new URLSearchParams(location.search).get('standaloneDrawingBoard')==='1'?'drawing-board.html':'tarot.html';
      const response=await fetch(rawBase+entry,{cache:'no-store'});
      if(!response.ok)throw new Error(`GitHub returned ${response.status}`);
      let html=await response.text();
      // The repository is larger than the CDN's package threshold. Stylesheets
      // cannot be assumed to be available as individual CDN assets. The preview
      // loader owns dependency delivery: embed the commit's exact CSS before
      // starting the application's scripts, keeping author cascade order.
      const styleLinks=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)];
      const replacements=new Map();
      const getCss=async(match)=>{
        const tag=match[0],path=tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
        if(!path||/^(?:https?:|data:|\/\/)/i.test(path))return;
        const target=new URL(path,rawBase);
        const fetchCss=async()=>{
          const signal=AbortSignal.timeout(15000);
          const result=await fetch(target.href,{cache:'no-store',signal});
          if(!result.ok)throw new Error('CSS '+path+' returned '+result.status);
          return result.text();
        };
        let css;
        try{css=await fetchCss()}
        catch(firstError){try{css=await fetchCss()}catch{throw firstError}}
        // Escaping closes neither this style element nor the document parser.
        css=css.replace(/<\/style/gi,'<\\/style');
        replacements.set(tag,'<style data-preview-css="'+path.replace(/"/g,'&quot;')+'">'+css+'</style>');
      };
      // Bound the fetch fanout to avoid exhausting mobile CDN/network sockets.
      let cursor=0;
      const workers=Array.from({length:Math.min(6,styleLinks.length)},async()=>{
        while(cursor<styleLinks.length){const link=styleLinks[cursor++];await getCss(link)}
      });
      await Promise.all(workers);
      for(const link of styleLinks){const replacement=replacements.get(link[0]);if(replacement)html=html.replace(link[0],replacement)}
      // The same loader owns local JavaScript delivery. A revision is not
      // previewable if its 100+ script tags depend on jsDelivr's GitHub package
      // limit or if some scripts silently receive a blocked response.
      // Fetch exact commit sources from GitHub and execute in author order.
      const scriptTags=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/gi)];
      const scripts=new Map();
      let scriptCursor=0;
      const scriptWorkers=Array.from({length:Math.min(8,scriptTags.length)},async()=>{
        while(scriptCursor<scriptTags.length){
          const match=scriptTags[scriptCursor++],tag=match[0],path=match[1];
          if(/^(?:https?:|data:|\/\/)/i.test(path))continue;
          const target=new URL(path,rawBase);
          let source;
          const load=async()=>{
            const response=await fetch(target.href,{cache:'no-store',signal:AbortSignal.timeout(15000)});
            if(!response.ok)throw new Error('JS '+path+' returned '+response.status);
            return response.text();
          };
          try{source=await load()}
          catch(firstError){try{source=await load()}catch{throw firstError}}
          // Execute classic scripts in their original parser order, from local
          // JavaScript Blobs. Do not inline source into HTML: some legitimate
          // modules contain HTML strings and their script terminators would
          // prematurely close the parser element, breaking the whole wheel.
          const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
          scripts.set(tag,'<script data-preview-js="'+path.replace(/"/g,'&quot;')+'" src="'+url+'"><\/script>');
        }
      });
      await Promise.all(scriptWorkers);
      for(const match of scriptTags){const replacement=scripts.get(match[0]);if(replacement)html=html.replace(match[0],replacement)}
      const base=`<base href="${assetBase}">`;
      if(/<head[^>]*>/i.test(html))html=html.replace(/<head([^>]*)>/i,`<head$1>${base}`);
      else html=base+html;
      document.open();
      document.write(html);
      document.close();
    }catch(error){
      status.textContent=`Preview failed to load revision ${ref}: ${error.message}`;
    }
  })();