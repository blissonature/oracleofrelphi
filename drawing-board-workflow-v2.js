// Oracle of Relphi Drawing Board enhancement layer.
// Native board state and rendering remain owned by tarot-app.js. This file owns
// only the stable Drawing Board UI, shipped spread definitions, and reading flow.
(function () {
  'use strict';
  if (!document.body?.classList.contains('relphi-dedicated-board')) return;
  if (window.__relphiDrawingBoardUnifiedV3) return;
  window.__relphiDrawingBoardUnifiedV3 = true;

  const PANEL_ID = 'shortListPanel';
  const CUSTOM_TEMPLATE_KEY = 'relphiDrawingBoardSpreadTemplatesV3';
  const STICKER_VISIBILITY_KEY = 'relphiDrawingBoardPositionStickersV3';
  const CANVAS_W = 900;
  const CANVAS_H = 760;
  const CARD_W = 174;
  const CARD_H = CARD_W * 866 / 500;
  const LABEL_H = 68;
  const GUTTER = 0;
  const START_EDGE_GUTTER = 4;
  const MAX_POSITIONS = 78; // One full tarot deck; dense layouts may zoom below card-scale defaults.

  let boardOpen = false;
  let initialized = false;
  let optionsSession = null;
  let focusIndex = -1;
  let suppressStripClickUntil = 0;
  let selectedReadingIndex = -1;
  let activeDraw = false;
  let repeatRiffle = null;
  let deckSpaceKey = '';
  let openTool = '';
  let transformEditingUnlocked = false;
  let showPositionStickers = readStickerVisibility();
  let surfaceReadingSession = null;
  let recursionSession = null;
  let recursionPortalLevel = 0;
  let attuneIndex = -1;
  let attuneViewportLock = null;
  let focusViewportLock = null;
  let settingsOpen = false;
  let settingsMode = 'free';
  let settingsBaseline = null;
  let freeSettingsSession = null;
  let boardSetupConfirmed = false;
  let boardConfigurationOpen = false;
  let viewportControlsExpanded = false;
  let boardBackgroundMode = '';
  const DRAW_UI_PREFS_KEY='relphiDrawingBoardDrawUI';
  const DEFAULT_SHUFFLE_SPEED=2;
  function normalizeShuffleSpeed(value){return typeof value==='number'&&Number.isFinite(value)?Math.max(.5,Math.min(4,Math.round(value*4)/4)):DEFAULT_SHUFFLE_SPEED;}
  function drawUIPrefs(){const p=safeLocalJson(DRAW_UI_PREFS_KEY,{});return {fan:p?.fan!==false,animations:p?.animations!==false,shuffleSpeed:normalizeShuffleSpeed(p?.shuffleSpeed)};}
  function writeDrawUIPrefs(p){try{localStorage.setItem(DRAW_UI_PREFS_KEY,JSON.stringify(p));}catch(_){}}
  let freeDrawMethod = safeLocalJson('relphiFreeDrawMethod','digital')==='physical'?'physical':'digital';
  // Native persistence can finish before this dynamically loaded workflow starts.
  let sacredResumeGateHandled = !window.RelphiDrawingBoardOptionsBridge?.readingMethod?.();
  const BOARD_TRANSFORM_LOCKS_KEY = 'relphiBoardTransformLocksV1';
  const BOARD_CARD_CONTROLS_FREE_KEY = 'relphiBoardCardControlsFreeV1';
  const BOARD_CARD_CONTROLS_BESPOKE_KEY = 'relphiBoardCardControlsBespokeV1';
  const BOARD_BACKGROUND_DEFAULT_KEY = 'relphiBoardBackgroundDefaultV1';
  const BOARD_RECENT_COLORS_KEY = 'relphiBoardRecentColorsV1';
  const BOARD_RECENT_IMAGES_KEY = 'relphiBoardRecentImagesV1';

  function panel() { return document.getElementById(PANEL_ID); }
  function prefabBridge() { return window.RelphiDrawingBoardPrefabsBridge || null; }
  function optionsBridge() { return window.RelphiDrawingBoardOptionsBridge || null; }
  function ledgerBridge() { return window.RelphiTarotLedgerBridge || null; }
  function readingMethod(){return optionsBridge()?.readingMethod?.()||'';}
  function persistedCraftedPath(){const method=readingMethod();return method==='free'?'':method;}
  function craftedReadingActive(){return !!persistedCraftedPath();}
  function readingActive(){return !!readingMethod();}
  function openingKeyActive(){return activeLayoutId()==='crowley-harmonic-divination-12';}
  function configuringCrafted(){return settingsOpen&&settingsMode==='crafted';}
  function canDraw(){return !configuringCrafted()&&sacredResumeGateHandled;}
  const READING_METHOD_TITLES=Object.freeze({free:'Free Reading',bespoke:'Bespoke Reading',templates:'Template Reading',blocks:'Building Blocks Reading',surface:'See What Surfaces',astro:'Astrological Tarot Reading'});
  // Native bridge persists the method. This workflow owns transitions and permissions.
  window.RelphiDrawingBoardFlow=Object.freeze({canDraw,drawNext:(selection='preferred')=>drawNextLogical(panel(),selection),clearCards:clearCardsOnly,fit:zoomExtents,viewportGesturesAllowed,openFocus,turnCard:turnDealtCard,conclude:concludeSacredReading,onRestore(){sacredResumeGateHandled=false;}});
  function zoomToolbarVisibleForState(root=panel()) {
    if(!root)return true;
    if(configuringCrafted()){
      return String(optionsSession?.path||persistedCraftedPath()||'')==='bespoke';
    }
    if(openingKeyActive())return true;
    if(craftedReadingActive()||boardHasCraftedStructure(root))return persistedCraftedPath(root)==='bespoke';
    return true;
  }
  function viewportGesturesAllowed(root=panel()) { return viewportControlsExpanded && zoomToolbarVisibleForState(root); }
  function cardControlsPath(root=panel()) {
    if(configuringCrafted())return optionsSession?.path==='bespoke'?'bespoke':'';
    if(craftedReadingActive()||boardHasCraftedStructure(root)) return persistedCraftedPath(root)==='bespoke' ? 'bespoke' : '';
    return 'free';
  }
  function cardControlsEnabled(root=panel()){
    const path=cardControlsPath(root);
    if(!path)return false;
    const key=path==='bespoke'?BOARD_CARD_CONTROLS_BESPOKE_KEY:BOARD_CARD_CONTROLS_FREE_KEY;
    try{return localStorage.getItem(key)!=='false';}catch(_){return true;}
  }
  function writeCardControlsEnabled(enabled,root=panel()){
    const path=cardControlsPath(root);
    if(!path)return false;
    const key=path==='bespoke'?BOARD_CARD_CONTROLS_BESPOKE_KEY:BOARD_CARD_CONTROLS_FREE_KEY;
    try{localStorage.setItem(key,String(!!enabled));}catch(_){}
    return true;
  }
  function bespokeEditingAllowed(){ return (optionsSession?.path || persistedCraftedPath() || 'bespoke') === 'bespoke'; }
  function transformEditingAllowed(root=panel()) {
    if(!root||!cardControlsEnabled(root))return false;
    if(configuringCrafted())return optionsSession?.path==='bespoke';
    if(craftedReadingActive()||boardHasCraftedStructure(root))return persistedCraftedPath(root)==='bespoke';
    return true;
  }
  function syncTransformEditingAvailability(root=panel()) {
    const allowed=transformEditingAllowed(root);
    root?.classList.toggle('relphi-transform-editing-unlocked',allowed);
    if(allowed)syncTransformLocks(root);
    else{
      root?.classList.remove('relphi-drag-unlocked','relphi-rotation-unlocked','relphi-scale-unlocked');
    }
    return allowed;
  }
  function syncZoomToolbarVisibility(root=panel()) {
    if(!root)return true;
    const visible=zoomToolbarVisibleForState(root);
    root.classList.toggle('relphi-hide-zoom-toolbar',!visible);
    const toolbar=root.querySelector('.card-row-workspace-toolbar.relphi-board-controller');
    if(toolbar)toolbar.setAttribute('aria-hidden',String(!visible));
    syncTransformEditingAvailability(root);
    return visible;
  }
  function visibleToolbarHeight(root=panel()) {
    const toolbar=root?.querySelector('.card-row-workspace-toolbar.relphi-board-controller');
    return toolbar && getComputedStyle(toolbar).display!=='none' ? toolbar.offsetHeight : 0;
  }
  function zoomLimits() {
    const limits=optionsBridge()?.zoomLimits || {};
    const min=Number(limits.min),max=Number(limits.max);
    return {
      min:Number.isFinite(min)&&min>0?min:.02,
      max:Number.isFinite(max)&&max>0?max:2.4
    };
  }
  function recursionFitZoomFloor(root=panel()) {
    if (!recursionActive()) return null;
    const workspace=root?.querySelector('.card-row-workspace');
    if (!workspace) return null;
    const bounds=renderedContentBounds(root);
    const area=layoutDeckSpace(root)?.area;
    const availableW=Math.max(1,area?.w||workspace.clientWidth-GUTTER*2);
    const availableH=Math.max(1,area?.h||workspace.clientHeight-visibleToolbarHeight(root)-GUTTER*2);
    const contentW=Math.max(1,bounds.maxX-bounds.minX);
    const contentH=Math.max(1,bounds.maxY-bounds.minY);
    const limits=zoomLimits();
    return clamp(Math.min(availableW/contentW,availableH/contentH),limits.min,limits.max);
  }
  function syncRecursionZoomFloor(root=panel()) {
    const input=zoomInput(root);
    if (!input) return null;
    if (!input.dataset.relphiBaseMin) input.dataset.relphiBaseMin=String(input.min || zoomLimits().min);
    const baseMin=Number(input.dataset.relphiBaseMin) || zoomLimits().min;
    const floor=recursionFitZoomFloor(root);
    const nextMin=Number.isFinite(floor)?Math.max(baseMin,floor):baseMin;
    input.min=String(nextMin);
    if ((Number(input.value)||1)<nextMin) {
      input.value=String(nextMin);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    return nextMin;
  }
  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value) || 0)); }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[ch]));
  }
  function slug(value) {
    return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60) || 'custom-spread';
  }
  function transform(x, y, scale = .66, rotation = 0, zIndex = 1) {
    return { x, y, scale, rotation, zIndex };
  }
  function position(id, label, drawOrder, point, extra = {}) {
    return { id, label, drawOrder, transform:point, ...extra };
  }

  function legacyGenericPositions(labels) {
    const count = Math.max(1, labels.length);
    if (count === 1) return [position('position-1', labels[0], 1, transform(.40,.22,1))];
    if (count <= 3) {
      const xs = count === 2 ? [.18,.58] : [.055,.355,.655];
      return labels.map((label,index) => position(`position-${index+1}`,label,index+1,transform(xs[index],.24,.88)));
    }
    if (count <= 6) {
      const xs = [.055,.355,.655], ys = [.10,.56];
      return labels.map((label,index) => position(`position-${index+1}`,label,index+1,transform(xs[index%3],ys[Math.floor(index/3)],.74)));
    }
    const cols = 4;
    const rows = Math.ceil(count / cols);
    const xs = [.015,.25,.485,.72];
    const ys = rows <= 2 ? [.12,.56] : rows === 3 ? [.02,.34,.66] : Array.from({length:rows},(_,i)=>.015+i*(.93/Math.max(1,rows-1)));
    const scale = rows <= 3 ? .62 : .52;
    return labels.map((label,index) => position(`position-${index+1}`,label,index+1,transform(xs[index%cols],ys[Math.floor(index/cols)],scale)));
  }
  function singleRowPositions(labels) {
    const count=Math.max(1,labels.length);
    const usableWidth=CANVAS_W-(START_EDGE_GUTTER*2);
    const scale=Math.min(.88,usableWidth/(CARD_W*count));
    const cardWidth=CARD_W*scale;
    const totalWidth=cardWidth*count;
    const startX=(CANVAS_W-totalWidth)/2;
    return labels.map((label,index)=>{
      const x=(startX+(index*cardWidth))/CANVAS_W;
      return position(`position-${index+1}`,label,index+1,transform(x,.24,scale));
    });
  }

  function autoLayoutViewport() {
    const root=panel();
    const workspace=root?.querySelector('.card-row-workspace');
    const hasVisibleWorkspace=!!(workspace?.clientWidth && workspace?.clientHeight);
    const width=hasVisibleWorkspace ? workspace.clientWidth : (root?.clientWidth || CANVAS_W);
    const height=hasVisibleWorkspace ? workspace.clientHeight-visibleToolbarHeight(root) : CANVAS_H;
    return {
      width:Math.max(1,width-START_EDGE_GUTTER*2),
      height:Math.max(1,height-START_EDGE_GUTTER*2)
    };
  }
  function genericPositions(labels) {
    const count=Math.max(1,labels.length);
    const viewport=autoLayoutViewport();
    // Portrait phone readings of three should occupy two columns. A single
    // three-card strip wastes the felt's height even when its mathematical
    // bounding-box score wins by a small margin.
    const portraitThree=count===3 && viewport.width<480 && viewport.height>viewport.width;
    let best=null;
    // Choose columns for the visible felt, not a fixed four-column grid.
    // Maximize the rendered card-plus-sticker size; prefer fewer empty slots
    // and then fewer columns when two arrangements fit equally well.
    for(let cols=1;cols<=count;cols++){
      if(portraitThree && cols!==2)continue;
      const rows=Math.ceil(count/cols);
      const fit=Math.min(
        viewport.width/(CARD_W*cols),
        viewport.height/((CARD_H+LABEL_H)*rows)
      );
      const unused=cols*rows-count;
      // Near-equal scale is not a reason to abandon the board's vertical space:
      // a short mobile felt otherwise chooses three tiny cards across one row.
      const nearEqual=best && Math.abs(fit-best.fit)<=Math.max(fit,best.fit)*.035;
      if(!best || (!nearEqual && fit>best.fit) ||
        (nearEqual && (cols<best.cols || (cols===best.cols && unused<best.unused)))){
        best={cols,rows,fit,unused};
      }
    }
    const cols=best?.cols||count;
    const rows=best?.rows||1;
    // Scale the logical coordinates into the board's 900 x 760 reference
    // space; zoomExtents subsequently expands the whole pack to the felt.
    const scale=clamp(Math.min(
      .88,
      (CANVAS_W-START_EDGE_GUTTER*2)/(CARD_W*cols),
      (CANVAS_H-START_EDGE_GUTTER*2)/((CARD_H+LABEL_H)*rows)
    ),.32,.88);
    const cardW=CARD_W*scale;
    const rowH=(CARD_H+LABEL_H)*scale;
    return labels.map((label,index)=>{
      const col=index%cols,row=Math.floor(index/cols);
      const rowCount=Math.min(cols,count-row*cols);
      const rowInset=(cols-rowCount)*cardW/2;
      const x=(START_EDGE_GUTTER+rowInset+col*cardW)/CANVAS_W;
      const y=(START_EDGE_GUTTER+LABEL_H*scale+row*rowH)/CANVAS_H;
      return position(`position-${index+1}`,label,index+1,transform(x,y,scale));
    });
  }
  function legacyDenseAutoLayout(layout,snapshot) {
    const positions=Array.isArray(layout?.positions)?layout.positions.slice().sort((a,b)=>Number(a.drawOrder)-Number(b.drawOrder)):[];
    if (layout?.id!=='custom-active' || positions.length<4) return false;
    const labels=positions.map((item,index)=>String(item.label || `Position ${index+1}`));
    const expected=legacyGenericPositions(labels);
    const close=(a,b)=>Math.abs(Number(a)-Number(b))<.0015;
    const closePx=(a,b)=>Math.abs(Number(a)-Number(b))<1;
    return positions.every((item,index)=>{
      const actual=item?.transform || {};
      const old=expected[index]?.transform || {};
      const location=snapshot?.rowEnvelopeLayout?.[index];
      const card=snapshot?.rowCardTransforms?.[index];
      // Respect personal placement, scaling and rotation rather than rewriting it.
      return close(actual.x,old.x)&&close(actual.y,old.y)&&close(actual.scale,old.scale)&&close(actual.rotation||0,old.rotation||0)
        && (!location || (closePx(location.x,old.x*CANVAS_W)&&closePx(location.y,old.y*CANVAS_H)))
        && (!card || (close(card.scale,old.scale)&&close(card.rotation||0,old.rotation||0)));
    });
  }
  function migrateLegacyDenseAutoLayout(root) {
    const state=currentPrefabState();
    const layout=state.activeLayout;
    const bridge=optionsBridge();
    const snap=bridge?.capture?.();
    if (!root || !layout || !snap || !legacyDenseAutoLayout(layout,snap)) return false;
    const ordered=layout.positions.slice().sort((a,b)=>Number(a.drawOrder)-Number(b.drawOrder));
    const packed=genericPositions(ordered.map((item,index)=>String(item.label || `Position ${index+1}`)));
    const nextLayout=clone(layout);
    nextLayout.positions=ordered.map((item,index)=>({
      ...clone(item),
      transform:clone(packed[index].transform),
      drawOrder:index+1
    }));
    snap.rowActiveLayout=nextLayout;
    snap.rowEnvelopeLayout={};
    snap.rowCardTransforms={};
    nextLayout.positions.forEach((item,index)=>{
      const value=item.transform;
      snap.rowEnvelopeLayout[index]={x:value.x*CANVAS_W,y:value.y*CANVAS_H};
      snap.rowCardTransforms[index]={scale:value.scale,rotation:value.rotation||0,zIndex:value.zIndex||1};
    });
    snap.rowPanX=0;
    snap.rowPanY=0;
    bridge.restore(snap);
    setTimeout(zoomExtents,0);
    return true;
  }

  const CELTIC_LABELS = [
    'What covers you',
    'What crosses you',
    'What crowns you',
    'What is beneath you',
    'What is behind you',
    'What is before you',
    'Yourself',
    'Your house',
    'Your hopes or fears',
    'What will come'
  ];
  const CELTIC_CROSS = {
    version:1,
    id:'celtic-cross-10',
    name:'Celtic Cross',
    cardCount:10,
    source:'shipped',
    editable:false,
    positions:[
      position('covering', CELTIC_LABELS[0], 1, transform(.20,.34,.48,0,20), { role:'covering' }),
      position('crossing', CELTIC_LABELS[1], 2, transform(.20,.34,.48,90,30), {
        role:'crossing', crosses:'covering',
        canonicalTransform:transform(.20,.34,.48,90,30),
        crossedTransform:transform(.20,.34,.48,90,30)
      }),
      position('crowning', CELTIC_LABELS[2], 3, transform(.20,.02,.48,0,4), { role:'crowning' }),
      position('beneath', CELTIC_LABELS[3], 4, transform(.20,.66,.48,0,4), { role:'beneath' }),
      position('behind', CELTIC_LABELS[4], 5, transform(.015,.34,.48,0,4), { role:'behind' }),
      position('before', CELTIC_LABELS[5], 6, transform(.385,.34,.48,0,4), { role:'before' }),
      position('self', CELTIC_LABELS[6], 7, transform(.70,.69,.44,0,4), { role:'self' }),
      position('house', CELTIC_LABELS[7], 8, transform(.70,.46,.44,0,4), { role:'house' }),
      position('hopes-fears', CELTIC_LABELS[8], 9, transform(.70,.23,.44,0,4), { role:'hopes-fears' }),
      position('outcome', CELTIC_LABELS[9], 10, transform(.70,.00,.44,0,4), { role:'outcome' })
    ],
    rules:{ allowReversals:true, allowRepeats:false, drawScope:'full' }
  };

  // Canonical Saturn Square: columns Past/Present/Future, rows Mind/Body/Spirit.
  // Position numbering is rendered by the template list; labels stay unnumbered.
  const SATURN_LABELS = [
    'Past Mind', 'Present Mind', 'Future Mind',
    'Past Body', 'Present Body', 'Future Body',
    'Past Spirit', 'Present Spirit', 'Future Spirit'
  ];
  // Three rows provide independent space for each card's top-edge sticker.
  // zoomExtents fits the complete nine-card field to the viewport.
  const SATURN_POINTS = [
    [.245,.025],[.405,.025],[.565,.025],
    [.245,.405],[.405,.405],[.565,.405],
    [.245,.785],[.405,.785],[.565,.785]
  ];
  const SATURN_SQUARE = {
    version:1,id:'saturn-square-9',name:'Saturn Square',cardCount:9,source:'shipped',editable:false,
    positions:SATURN_LABELS.map((label,index) => position(`saturn-${index + 1}`,label,index + 1,transform(SATURN_POINTS[index][0],SATURN_POINTS[index][1],.74))),
    rules:{ allowReversals:true, allowRepeats:false, drawScope:'full' }
  };

  const HOUSE_POLARITY_LABELS = [
    '1 · Aries · I','7 · Libra · You',
    '2 · Taurus · Mine','8 · Scorpio · Ours',
    '3 · Gemini · Word','9 · Sagittarius · Meaning',
    '4 · Cancer · Interior','10 · Capricorn · Form',
    '5 · Leo · Heart','11 · Aquarius · Field',
    '6 · Virgo · Distinction','12 · Pisces · Dissolution'
  ];
  const POLARITIES_ID='six-polarities-houses-12'; // stable saved-template identity; now Zodiac Polarities
  const HOUSE_AXES_ID='six-polarities-connected-houses-12';
  const POLARITY_AXES=Object.freeze(['Self–Other','Mine–Ours','Word–Meaning','Interior–Form','Heart–Field','Distinction–Dissolution']);
  function polarityPositions(cusps=null,viewport=null){
    // The zodiac is fixed to Sky Chart's orientation; a 15° clockwise offset
    // puts Aries just above the left horizon. House mode uses true cusp angles.
    const points=HOUSE_POLARITY_LABELS.map((label,index)=>{
      const houseIndex=Math.floor(index/2)+(index%2)*6;
      const angle=Math.PI+(cusps?Number(cusps[houseIndex])*Math.PI/180:houseIndex*Math.PI/6+Math.PI/12);
      return {label:cusps?'House '+(houseIndex+1):label.replace(/^\d+ · /,''),x:Math.cos(angle),y:Math.sin(angle)};
    });
    const W=Math.max(1,viewport?.width||1000),H=Math.max(1,viewport?.height||580);
    let best=null;
    // Fit an upright, non-overlapping equal-card ellipse, including the
    // position sticker above each card. Search aspect ratios, not card identities.
    for(let step=0;step<=60;step++){
      const ratio=1.15+step*.025,rx=Math.min(445,375*ratio),ry=rx/ratio;
      let limit=2.5;
      for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
        limit=Math.min(limit,Math.max(rx*Math.abs(points[i].x-points[j].x)/(CARD_W+6),ry*Math.abs(points[i].y-points[j].y)/(CARD_H+57)));
      }
      const scale=Math.max(.32,limit*.98);
      const width=rx*(Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)))+CARD_W*scale;
      const height=ry*(Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y)))+(CARD_H+51)*scale;
      const score=scale*Math.min(W/width,H/height),feasible=limit>=.32;
      if(!best||(feasible&&!best.feasible)||(feasible===best.feasible&&(score>best.score+1e-6||(Math.abs(score-best.score)<=1e-6&&Math.abs(ratio-1.6)<Math.abs(best.ratio-1.6)))))best={rx,ry,scale,score,ratio,feasible};
    }
    return points.map((p,index)=>position('polarity-'+(index+1),p.label,index+1,transform((CANVAS_W/2+best.rx*p.x)/CANVAS_W,(CANVAS_H/2+best.ry*p.y)/CANVAS_H,best.scale)));
  }
  const HOUSE_POLARITIES = {
    version:1,id:'six-polarities-houses-12',name:'Six Polarities · Zodiac',cardCount:12,source:'shipped',editable:false,
    positions:polarityPositions(),
    rules:{ allowReversals:true, allowRepeats:false, drawScope:'full' }
  };


  const CONNECTED_HOUSE_POLARITIES={...HOUSE_POLARITIES,id:HOUSE_AXES_ID,name:'Six Polarities · Houses',positions:polarityPositions(Array.from({length:12},(_,i)=>i*30))};

  const RECURSION_ID = 'relphi-recursion-13';
  const LEGACY_RECURSION_ID = 'relphi-recursion-22';
  const RECURSION_LEVELS = 4;
  const RECURSION_CARD_COUNT = RECURSION_LEVELS*3+1;
  const RECURSION_VEILVA_BODIES = Object.freeze(['saturn','jupiter','mars','sun','venus','mercury','moon']);
  const RECURSION_LOGO_GEOMETRY = Object.freeze({
    // Transform coordinates are the unscaled card-envelope top-lefts.
    // At the canonical .44 card scale, each card face is centered inside one logo circle.
    mem:Object.freeze({x:.310,y:.170}),
    aleph:Object.freeze({x:.490,y:.170}),
    shin:Object.freeze({x:.310,y:.385}),
    earth:Object.freeze({x:.490,y:.385})
  });
  const RECURSION_TRIAD = Object.freeze([
    { key:'mem', label:'Mem · Water', glyph:'מ', role:'recursion-mem', ...RECURSION_LOGO_GEOMETRY.mem },
    { key:'aleph', label:'Aleph · Air', glyph:'א', role:'recursion-aleph', ...RECURSION_LOGO_GEOMETRY.aleph },
    { key:'shin', label:'Shin · Fire', glyph:'ש', role:'recursion-shin', ...RECURSION_LOGO_GEOMETRY.shin }
  ]);
  function recursionPositions(levelCount=RECURSION_LEVELS) {
    const positions=[];
    let drawOrder=1;
    for (let level=1;level<=levelCount;level++) {
      RECURSION_TRIAD.forEach(item=>{
        positions.push(position(
          `recursion-${level}-${item.key}`,
          `Level ${level} · ${item.label}`,
          drawOrder++,
          transform(item.x,item.y,.44),
          { role:item.role, recursionLevel:level, recursionElement:item.key, recursionGlyph:item.glyph }
        ));
      });
      if (level===levelCount) {
        positions.push(position(
          `recursion-${level}-earth`,
          `Level ${level} · Earth · Completion · Seed`,
          drawOrder++,
          transform(RECURSION_LOGO_GEOMETRY.earth.x,RECURSION_LOGO_GEOMETRY.earth.y,.44),
          { role:'recursion-earth', recursionLevel:level, recursionElement:'earth', recursionGlyph:'🜃' }
        ));
      }
    }
    return positions;
  }
  const RELPHI_RECURSION = {
    version:1,
    id:RECURSION_ID,
    name:'Relphi Recursive Reading',
    cardCount:RECURSION_CARD_COUNT,
    virtualPositionCount:RECURSION_LEVELS-1,
    source:'shipped',
    editable:false,
    recursion:true,
    positions:recursionPositions(),
    rules:{ allowReversals:true, allowRepeats:false, drawScope:'full' }
  };

  // Authored card centers in the native 900 × 760 envelope space.
  // These layouts teach that referents need not occupy a rectangular grid.
  const SHAPED_SPREADS=Object.freeze({
    'choice-path-3':{scale:.76,centers:[[255,175],[645,175],[450,570]]},
    'relationship-check-in-5':{scale:.60,centers:[[315,155],[585,155],[195,365],[705,365],[450,610]]},
    'hope-and-comfort-5':{scale:.52,centers:Array.from({length:5},(_,i)=>{
      const angle=-Math.PI/2+i*2*Math.PI/5;
      return [450+275*Math.cos(angle),385+260*Math.sin(angle)];
    })}
  });
  function shippedSpreadPositions(item){
    const shape=SHAPED_SPREADS[item.id];
    if(!shape)return singleRowPositions(item.labels);
    return item.labels.map((label,index)=>{
      const [cx,cy]=shape.centers[index],scale=shape.scale;
      return position('position-'+(index+1),label,index+1,transform((cx-CARD_W*scale/2)/CANVAS_W,(cy-CARD_H*scale/2)/CANVAS_H,scale));
    });
  }
  const SHIPPED = [
    { id:'past-present-future-3', name:'Past · Present · Future', labels:['Past','Present','Future'] },
    { id:'situation-challenge-strategy-3', name:'Situation · Challenge · Strategy', labels:['Situation','Challenge','Strategy'] },
    { id:'choice-path-3', name:'Choice Path', labels:['Option A','Option B','Advice'] },
    { id:'relationship-check-in-5', name:'Relationship Check-In', labels:['You','Other','Bond','Challenge','Next step'] },
    { id:'hope-and-comfort-5', name:'Hope and Comfort', labels:['Confusion','Comfort','Lesson','Support','Next step'] }
  ].map(item => ({
    version:1,id:item.id,name:item.name,cardCount:item.labels.length,source:'shipped',editable:false,
    positions:shippedSpreadPositions(item),rules:{ allowReversals:true,allowRepeats:false,drawScope:'full' }
  })).concat([
    SATURN_SQUARE,
    CELTIC_CROSS,
    HOUSE_POLARITIES,
    CONNECTED_HOUSE_POLARITIES,
    RELPHI_RECURSION,
    {
      version:1,
      id:'crowley-harmonic-divination-12',
      name:'Opening of the Key · Full Divination',
      cardCount:12,
      source:'shipped',
      editable:false,
      helper:'crowley-harmonic',
      methodOperations:[
        {number:1,name:'Opening of the Question',structure:'IHVH · four piles'},
        {number:2,name:'Development of the Question',structure:'12 astrological houses'},
        {number:3,name:'Further Development of the Question',structure:'12 zodiac signs'},
        {number:4,name:'Penultimate Aspects of the Question',structure:'Significator + 36-card ring'},
        {number:5,name:'Final Result',structure:'10 Tree of Life piles'}
      ],
      positions:Array.from({length:12}, (_, index) => {
        const angle=(-90 + index*30) * Math.PI / 180;
        const x=.43 + Math.cos(angle)*.34;
        const y=.39 + Math.sin(angle)*.31;
        return {
          id:'crowley-' + (index+1),
          label:String(index+1),
          drawOrder:index+1,
          transform:transform(x,y,.43,0),
          harmonicIndex:index
        };
      }),
      rules:{allowReversals:false,allowRepeats:false,drawScope:'full'}
    }
  ]);

  function readCustomTemplates() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CUSTOM_TEMPLATE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter(item => item && Array.isArray(item.positions) && item.positions.length) : [];
    } catch (_) { return []; }
  }
  function writeCustomTemplates(items) {
    try { localStorage.setItem(CUSTOM_TEMPLATE_KEY, JSON.stringify(items)); } catch (_) {}
  }
  function allTemplates() { return SHIPPED.concat(readCustomTemplates()); }
  function templateById(id) {
    // Old saved readings keep their original depth and card identities; only the
    // four-level template is offered for new readings.
    if(id===LEGACY_RECURSION_ID)return {...RELPHI_RECURSION,id:LEGACY_RECURSION_ID,cardCount:22,virtualPositionCount:6,positions:recursionPositions(7)};
    return allTemplates().find(item => item.id === id) || null;
  }
  function readStickerVisibility() {
    try { return localStorage.getItem(STICKER_VISIBILITY_KEY) !== 'false'; } catch (_) { return true; }
  }
  function writeStickerVisibility(value) {
    showPositionStickers = !!value;
    try { localStorage.setItem(STICKER_VISIBILITY_KEY, String(showPositionStickers)); } catch (_) {}
  }

  window.RelphiDrawingBoardSpreadPrefabs = Object.freeze({
    shipped:SHIPPED,
    all:allTemplates,
    byId:templateById
  });

  function currentSnapshot() { return optionsBridge()?.capture?.() || null; }
  function currentPrefabState() { return prefabBridge()?.getState?.() || {}; }
  function templateAppearanceFromSnapshot(snapshot=currentSnapshot()||{}) {
    return {
      tableColor:String(snapshot.rowTableColor||'#7d1f28'),
      tableImage:String(snapshot.rowTableImage||''),
      placeholderColor:String(snapshot.rowEnvelopeColor||'#f3f0ea'),
      placeholderImage:String(snapshot.rowEnvelopeImage||'')
    };
  }
  function normalizedTemplateAppearance(template) {
    const appearance=template?.appearance;
    if(!appearance||typeof appearance!=='object')return null;
    return {
      tableColor:String(appearance.tableColor||'#7d1f28'),
      tableImage:String(appearance.tableImage||''),
      placeholderColor:String(appearance.placeholderColor||'#f3f0ea'),
      placeholderImage:String(appearance.placeholderImage||'')
    };
  }
  function applyTemplateAppearance(template,root=panel()) {
    const appearance=normalizedTemplateAppearance(template);
    const bridge=optionsBridge(),snap=bridge?.capture?.();
    if(!appearance||!bridge||!snap)return false;
    snap.rowTableColor=appearance.tableColor;
    snap.rowTableImage=appearance.tableImage;
    snap.rowEnvelopeColor=appearance.placeholderColor;
    snap.rowEnvelopeImage=appearance.placeholderImage;
    bridge.restore(snap);
    boardBackgroundMode=appearance.tableImage||appearance.placeholderImage?'image':'color';
    return true;
  }
  function activeLayoutId() { return String(currentPrefabState().activeLayout?.id || ''); }
  function currentSlotCount(root = panel()) {
    return Math.max(
      Number(currentPrefabState().slotCount) || 0,
      root?.querySelectorAll('.card-row-board>.card-row-item').length || 0
    );
  }
  function currentCardCount(root = panel()) { return root?.querySelectorAll('.card-row-board [data-row-card]').length || 0; }
  function canonicalPositions() {
    const layout=currentPrefabState().activeLayout;
    if (Array.isArray(layout?.positions) && layout.positions.length) {
      return layout.positions.slice().sort((a,b)=>(Number(a.drawOrder)||0)-(Number(b.drawOrder)||0));
    }
    return Array.from({length:currentSlotCount()},(_,index)=>({id:`position-${index+1}`,drawOrder:index+1}));
  }
  function positionIdAt(index, snap=currentSnapshot() || {}) {
    return String(snap.rowPositionMeta?.[index]?.id || snap.rowActiveLayout?.positions?.[index]?.id || `position-${index+1}`);
  }
  function positionRoleAt(index, snap=currentSnapshot() || {}) {
    return String(snap.rowPositionMeta?.[index]?.role || '');
  }
  function nativeIndexForPositionId(id, snap=currentSnapshot() || {}) {
    const target=String(id || '');
    const meta=Array.isArray(snap.rowPositionMeta) ? snap.rowPositionMeta : [];
    const found=meta.findIndex(item=>String(item?.id || '')===target);
    return found>=0 ? found : null;
  }
  function orderedNativePositionIndices() {
    const snap=currentSnapshot() || {};
    const count=currentSlotCount();
    const seen=new Set();
    const result=[];
    canonicalPositions().forEach((position,fallbackIndex)=>{
      const resolved=nativeIndexForPositionId(position.id,snap);
      const index=resolved==null ? fallbackIndex : resolved;
      if (index>=0 && index<count && !seen.has(index)) { seen.add(index); result.push(index); }
    });
    for (let index=0;index<count;index++) if (!seen.has(index)) result.push(index);
    return result;
  }
  function polarityRound(index){
    if(![POLARITIES_ID,HOUSE_AXES_ID].includes(activeLayoutId()))return null;
    const order=orderedNativePositionIndices(),logical=order.indexOf(index);
    if(order.length!==12||logical<0)return null;
    const round=Math.floor(logical/2);
    return {round,axis:POLARITY_AXES[round],pair:order.slice(round*2,round*2+2),order,logical};
  }
  function polarityHeading(info){return 'Round '+(info.round+1)+' of 6 · '+info.axis;}
  function configuredPositionCount() {
    const snap=currentSnapshot() || {};
    return Math.max(
      Array.isArray(snap.shortListPositionLabels) ? snap.shortListPositionLabels.length : 0,
      Array.isArray(snap.rowPositionMeta) ? snap.rowPositionMeta.length : 0,
      Number(currentPrefabState().activeLayout?.cardCount) || 0
    );
  }

  function blankDraft() {
    return { templateId:'', basedOnTemplateId:'', labels:[], positionPacks:[], positionSettings:[], pack:'full', keywordTags:[], keywordMatchMode:'any', stickers:true, reversals:true, repeats:false, templateName:'Unnamed Template' };
  }
  function draftFromState() {
    const snap = currentSnapshot() || {};
    const state = currentPrefabState();
    const activeId=String(state.activeLayout?.id || '');
    const knownTemplate=templateById(activeId);
    return {
      templateId:knownTemplate ? activeId : '',
      basedOnTemplateId:String(state.activeLayout?.basedOn || (knownTemplate ? activeId : '')),
      labels:Array.isArray(snap.shortListPositionLabels) ? snap.shortListPositionLabels.slice() : [],
      positionPacks:Array.from({length:Array.isArray(snap.shortListPositionLabels)?snap.shortListPositionLabels.length:0},(_,index)=>
        String(snap.rowPositionMeta?.[index]?.drawScope || state.activeLayout?.positions?.[index]?.drawScope || '')
      ),
      positionSettings:Array.from({length:Array.isArray(snap.shortListPositionLabels)?snap.shortListPositionLabels.length:0},(_,index)=>({
        pack:String(snap.rowPositionMeta?.[index]?.drawScope || state.activeLayout?.positions?.[index]?.drawScope || snap.rowDrawScope || 'full'),
        reversals:snap.rowPositionMeta?.[index]?.allowReversals ?? state.activeLayout?.positions?.[index]?.allowReversals ?? (snap.rowAllowReversals !== false),
        repeats:snap.rowPositionMeta?.[index]?.allowRepeats ?? state.activeLayout?.positions?.[index]?.allowRepeats ?? !!snap.rowAllowRepeats,
        cardCount:Math.max(1,Number(snap.rowPositionMeta?.[index]?.cardCount ?? state.activeLayout?.positions?.[index]?.cardCount ?? 1)||1),
        linkTo:String(snap.rowPositionMeta?.[index]?.linkTo ?? state.activeLayout?.positions?.[index]?.linkTo ?? '')
      })),
      pack:String(snap.rowDrawScope || 'full'),
      keywordTags:Array.isArray(snap.rowSelectedTags) ? snap.rowSelectedTags.slice() : [],
      keywordMatchMode:snap.rowTagMatchMode==='all' ? 'all' : 'any',
      stickers:showPositionStickers,
      reversals:snap.rowAllowReversals !== false,
      repeats:!!snap.rowAllowRepeats,
      templateName:String(state.activeLayout?.name || '')
    };
  }
  function cleanDraftForOptionsPath(seed={}) {
    const next=blankDraft();
    next.pack=String(seed.pack||'full');
    next.keywordTags=Array.isArray(seed.keywordTags)?seed.keywordTags.slice():[];
    next.keywordMatchMode=seed.keywordMatchMode==='all'?'all':'any';
    next.stickers=seed.stickers!==false;
    next.reversals=seed.reversals!==false;
    next.repeats=!!seed.repeats;
    return next;
  }
  function restoreOptionsPathDraft(session,path) {
    const key=String(path||'');
    const saved=key&&session?.pathDrafts?.[key];
    return saved ? clone(saved) : cleanDraftForOptionsPath(session?.pathSeedDraft||session?.draft||{});
  }
  function switchOptionsPath(session,nextPath) {
    if(!session)return false;
    const current=String(session.path||'');
    const next=String(nextPath||'');
    session.pathDrafts ||= {};
    if(current)session.pathDrafts[current]=clone(session.draft);
    session.path=next;
    session.draft=restoreOptionsPathDraft(session,next);
    session.pathCollapsed=false;
    session.suggestions=[];
    session.suggestionPacks=[];
    session.blockSelection={};
    session.blockQuestionText='';
    return true;
  }

  function freeSettingsDraftFromState() {
    const draft=draftFromState();
    return {
      pack:draft.pack||'full',
      keywordTags:Array.isArray(draft.keywordTags)?draft.keywordTags.slice():[],
      keywordMatchMode:draft.keywordMatchMode==='all'?'all':'any',
      stickers:draft.stickers!==false,
      reversals:draft.reversals!==false,
      repeats:!!draft.repeats
    };
  }

  function freeSettingsAreDefault(draft=freeSettingsDraftFromState()) {
    return String(draft.pack||'full')==='full' &&
      !(draft.keywordTags||[]).length &&
      draft.keywordMatchMode!=='all' &&
      draft.stickers===false &&
      draft.reversals!==false &&
      !draft.repeats;
  }

  function transformLocks() {
    const saved=safeLocalJson(BOARD_TRANSFORM_LOCKS_KEY,{drag:true,rotation:true,scale:true});
    return {
      drag:saved?.drag!==false,
      rotation:saved?.rotation!==false,
      scale:saved?.scale!==false
    };
  }
  function writeTransformLocks(value) {
    try { localStorage.setItem(BOARD_TRANSFORM_LOCKS_KEY,JSON.stringify(value)); } catch (_) {}
  }
  function syncTransformLocks(root=panel()) {
    const locks=transformLocks();
    root?.classList.toggle('relphi-drag-unlocked',!!locks.drag);
    root?.classList.toggle('relphi-rotation-unlocked',!!locks.rotation);
    root?.classList.toggle('relphi-scale-unlocked',!!locks.scale);
    return locks;
  }

  function safeLocalJson(key,fallback) {
    try { const value=JSON.parse(localStorage.getItem(key)||'null'); return value ?? fallback; } catch (_) { return fallback; }
  }
  function boardBackgroundDefault() {
    const saved=safeLocalJson(BOARD_BACKGROUND_DEFAULT_KEY,null);
    if(saved && (saved.mode==='color'||saved.mode==='image')) return {
      mode:saved.mode,
      color:String(saved.color||'#7d1f28'),
      image:String(saved.image||'')
    };
    return {mode:'color',color:'#7d1f28',image:''};
  }
  function writeBoardBackgroundDefault(value) {
    try { localStorage.setItem(BOARD_BACKGROUND_DEFAULT_KEY,JSON.stringify(value)); } catch (_) {}
  }
  function normalizeRecent(values,type) {
    const now=Date.now();
    return (Array.isArray(values)?values:[]).map((item,index)=>{
      if(type==='color' && typeof item==='string') return {value:item,pinned:false,lastUsed:now-index};
      if(type==='image' && item?.data && !('lastUsed' in item)) return {data:item.data,name:item.name||'Image',pinned:false,lastUsed:now-index};
      return item;
    }).filter(item=>type==='color'?!!item?.value:!!item?.data);
  }
  function pruneRecents(values) {
    const pinned=values.filter(item=>item.pinned);
    const loose=values.filter(item=>!item.pinned).sort((a,b)=>(b.lastUsed||0)-(a.lastUsed||0)).slice(0,8);
    return [...pinned,...loose];
  }
  function recentBoardColors() {
    return pruneRecents(normalizeRecent(safeLocalJson(BOARD_RECENT_COLORS_KEY,[]),'color'));
  }
  function rememberBoardColor(value,pinned=null) {
    const color=String(value||'').trim(); if(!color)return;
    const existing=recentBoardColors().find(item=>item.value===color);
    const item={value:color,pinned:pinned==null?!!existing?.pinned:!!pinned,lastUsed:Date.now()};
    const next=pruneRecents([item,...recentBoardColors().filter(other=>other.value!==color)]);
    try { localStorage.setItem(BOARD_RECENT_COLORS_KEY,JSON.stringify(next)); } catch (_) {}
  }
  function recentBoardImages() {
    return pruneRecents(normalizeRecent(safeLocalJson(BOARD_RECENT_IMAGES_KEY,[]),'image'));
  }
  function rememberBoardImage(data,name='Image',pinned=null) {
    const value=String(data||''); if(!value)return;
    const existing=recentBoardImages().find(item=>item.data===value);
    const item={data:value,name:String(name||existing?.name||'Image').slice(0,60),pinned:pinned==null?!!existing?.pinned:!!pinned,lastUsed:Date.now()};
    const next=pruneRecents([item,...recentBoardImages().filter(other=>other.data!==value)]);
    try { localStorage.setItem(BOARD_RECENT_IMAGES_KEY,JSON.stringify(next)); } catch (_) {}
  }
  function boardResetReasons(root=panel()) {
    const snap=currentSnapshot()||{};
    const cards=currentCardCount(root);
    const crafted=boardHasCraftedStructure(root);
    const meaningfulGeometry=cards>0||crafted;
    const background=boardBackgroundDefault();
    const backgroundChanged=String(snap.rowTableColor||'#7d1f28')!==String(background.color||'#7d1f28') ||
      String(snap.rowTableImage||'')!==(background.mode==='image'?String(background.image||''):'');
    const appearanceChanged=String(snap.rowEnvelopeColor||'#f3f0ea')!=='#f3f0ea' ||
      snap.rowSnapEnabled===false ||
      String(snap.rowSnapGrid||'one-eighth')!=='one-eighth' ||
      snap.rowRotationSnapEnabled===false ||
      Number(snap.rowRotationSnapDegrees||15)!==15 ||
      backgroundChanged ||
      Object.keys(snap.rowEnvelopeArt||{}).length>0 ||
      Object.keys(snap.customCardArt||{}).length>0;
    const geometryChanged=meaningfulGeometry&&(
      Object.keys(snap.rowEnvelopeLayout||{}).length>0 ||
      Object.keys(snap.rowCardTransforms||{}).length>0
    );
    return {
      cards:cards>0,
      crafted,
      drawSettings:!freeSettingsAreDefault(),
      appearance:appearanceChanged,
      geometry:geometryChanged
    };
  }
  function boardCanReset(root=panel()) {
    return Object.values(boardResetReasons(root)).some(Boolean);
  }

  function ensureSettingsTransaction(root=panel()) {
    if(settingsBaseline||!root)return;
    settingsBaseline={
      snapshot:clone(currentSnapshot()||{}),
      stickers:showPositionStickers,
      method:readingMethod(),
      surfaceReadingSession:clone(surfaceReadingSession),
      recursionSession:clone(recursionSession),
      recursionPortalLevel:Number(recursionPortalLevel)||0
    };
    settingsMode='free';
    freeSettingsSession={draft:freeSettingsDraftFromState()};
  }

  function syncSettingsViewportHeight(root=panel()) {
    const settingsPanel=root?.querySelector('.card-row-drawing-board > .relphi-board-settings-panel');
    if(!settingsPanel || settingsPanel.hidden)return;
    const viewport=window.visualViewport;
    const viewportTop=Number(viewport?.offsetTop)||0;
    const viewportHeight=Number(viewport?.height)||window.innerHeight||document.documentElement.clientHeight||0;
    const viewportBottom=viewportTop+viewportHeight;
    settingsPanel.style.setProperty('--relphi-settings-visual-top',viewportTop+'px');
    settingsPanel.style.setProperty('--relphi-settings-visible-height',Math.max(180,Math.floor(viewportHeight))+'px');
    const panelTop=settingsPanel.getBoundingClientRect().top;
    const available=Math.max(0,Math.floor(viewportBottom-Math.max(panelTop,viewportTop)-8));
    settingsPanel.style.setProperty('--relphi-settings-viewport-height',available+'px');
  }

  function installSettingsViewportGuard(root=panel()) {
    if(!root || root.dataset.relphiSettingsViewportGuard==='true')return;
    root.dataset.relphiSettingsViewportGuard='true';
    const sync=()=>{if(settingsOpen)syncSettingsViewportHeight(root);};
    window.addEventListener('resize',sync,{passive:true});
    window.addEventListener('scroll',sync,{passive:true});
    window.visualViewport?.addEventListener('resize',sync,{passive:true});
    window.visualViewport?.addEventListener('scroll',sync,{passive:true});
  }

  const READING_METHOD_ICONS=Object.freeze({
    free:'<rect x="7" y="3" width="13" height="17" rx="2"/><path d="M4 7H3v14h13"/>',
    bespoke:'<path d="M4 5h12M4 10h9M4 15h5m3 5 2-5 6-6 3 3-6 6z"/>',
    templates:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11"/>',
    blocks:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
    surface:'<path d="M2 8c3-4 5-4 8 0s5 4 8 0l4-2M2 14c3-4 5-4 8 0s5 4 8 0l4-2M2 20c3-4 5-4 8 0s5 4 8 0l4-2"/>',
    astro:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="1"/>'
  });
  function selectedReadingMethod(){return configuringCrafted()?optionsSession?.path||'bespoke':readingMethod()||'free';}
  function readingMethodMarkup(){
    return Object.entries(READING_METHOD_ICONS).map(([id,shape])=>'<button type="button" data-reading-method="'+id+'" '+(id==='free'?'':'data-referent-path="'+id+'" ')+'aria-label="'+escapeHtml(READING_METHOD_TITLES[id])+'" title="'+escapeHtml(READING_METHOD_TITLES[id])+'" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shape+'</svg></button>').join('');
  }
  function chooseReadingMethod(root,id){
    if(!root||readingActive()||!READING_METHOD_ICONS[id])return false;
    if(id==='free'){
      if(configuringCrafted())cancelBoardSettings(root);
      return true;
    }
    return openOptions(root,id);
  }
  function ensureBoardChrome(root=panel()) {
    const boardDrawer=root?.querySelector('.card-row-drawing-board');
    const summary=boardDrawer?.querySelector(':scope > summary');
    const boardMode=root?.querySelector('.drawing-board-board-mode');
    const topActions=root?.querySelector('.drawing-board-top-actions');
    if(!root||!boardDrawer||!summary||!boardMode||!topActions)return null;

    boardDrawer.open=true;
    summary.hidden=true;

    let bar=boardDrawer.querySelector(':scope > .relphi-board-commandbar');
    if(!bar){
      bar=document.createElement('div');
      bar.className='relphi-board-commandbar';
      bar.innerHTML='<div class="relphi-board-command-title"><strong>Drawing Board</strong><span class="relphi-board-command-count">0</span></div><div class="relphi-reading-methods" role="group" aria-label="Reading method">'+readingMethodMarkup()+'</div><div class="relphi-board-sky-row"></div><div class="relphi-board-command-left"><button type="button" id="relphiBoardSettingsButton" aria-expanded="false">Settings</button></div>';
      summary.insertAdjacentElement('afterend',bar);
      bar.querySelectorAll('[data-reading-method]').forEach(button=>button.addEventListener('click',()=>chooseReadingMethod(root,button.dataset.readingMethod)));
    }
    const count=bar.querySelector('.relphi-board-command-count');
    if(count)count.textContent=String(currentCardCount(root));

    topActions.classList.add('relphi-board-command-actions');
    if(topActions.parentElement!==bar)bar.appendChild(topActions);
    // Sky Connector installs itself into the native action host. Reparenting that
    // host can happen after its own install event, so explicitly restore it here.
    window.RelphiSkyConnector?.install?.();

    // A command cluster is one layout unit; narrow chrome wraps clusters,
    // never splits the history controls or the shuffle/draw controls.
    const actionGroup=(name,label)=>{let group=topActions.querySelector(':scope > .relphi-'+name+'-actions');if(!group){group=document.createElement('div');group.className='relphi-board-action-group relphi-'+name+'-actions';group.setAttribute('role','group');group.setAttribute('aria-label',label);topActions.appendChild(group);}return group;};
    const historyActions=actionGroup('history','Reading history'),drawActions=actionGroup('draw','Drawing controls');
    const clear=root.querySelector('#clearShortListCardsOnly');
    const undo=root.querySelector('#undoShortList');
    const redo=root.querySelector('#redoShortList');
    const draw=root.querySelector('#drawRandomRowCard');
    let reset=root.querySelector('#relphiResetBoard');
    if(!reset){
      reset=document.createElement('button');
      reset.type='button';
      reset.id='relphiResetBoard';
      reset.textContent='Reset Board';
    }
    reset.title='Restore default settings';
    reset.setAttribute('aria-label','Restore default settings');
    reset.hidden=readingActive()||configuringCrafted();
    reset.disabled=reset.hidden||!boardCanReset(root);
    bar.querySelector('.relphi-board-command-left').prepend(reset);
    if(clear){
      clear.textContent='Conclude';
      clear.title='Conclude the sacred reading';
      clear.setAttribute('aria-label','Conclude the sacred reading');
    }
    const freeMode=!craftedReadingActive();
    bar.classList.toggle('relphi-board-free-mode',freeMode);
    if(undo)undo.hidden=!freeMode;
    if(redo)redo.hidden=!freeMode;
    if(undo){
      undo.classList.add('board-history-icon');
      undo.title='Undo';
      undo.setAttribute('aria-label','Undo');
      if(!undo.querySelector('svg')) undo.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7 4 12l5 5"></path><path d="M4 12h9a7 7 0 0 1 7 7"></path></svg>';
      historyActions.appendChild(undo);
    }
    if(redo){
      redo.classList.add('board-history-icon');
      redo.title='Redo';
      redo.setAttribute('aria-label','Redo');
      if(!redo.querySelector('svg')) redo.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="m15 7 5 5-5 5"></path><path d="M20 12h-9a7 7 0 0 0-7 7"></path></svg>';
      historyActions.appendChild(redo);
    }
    if(clear){
      let split=historyActions.querySelector('.relphi-conclude-split');
      if(!split){split=document.createElement('div');split.className='relphi-conclude-split';historyActions.appendChild(split);}
      split.prepend(clear);
      let toggle=split.querySelector('[data-conclude-menu]');
      if(!toggle){toggle=document.createElement('button');toggle.type='button';toggle.dataset.concludeMenu='';toggle.innerHTML=boardChevron('down');toggle.setAttribute('aria-label','Conclude options');toggle.setAttribute('aria-controls','relphiGatherCards');toggle.setAttribute('aria-expanded','false');toggle.onclick=()=>concludeSacredReading(panel(),true);split.appendChild(toggle);}
      split.hidden=!readingActive()||configuringCrafted();toggle.hidden=openingKeyActive();toggle.disabled=activeDraw;
    }
    let consult=topActions.querySelector('#relphiFocusConsult');
    if(!consult){
      consult=document.createElement('button');consult.type='button';consult.id='relphiFocusConsult';consult.className='board-history-icon';
      consult.setAttribute('aria-label','Focus View');consult.title='Focus View';
      consult.innerHTML='<svg class="relphi-focus-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M12 7v2m0 6v2M7 12h2m6 0h2"/><circle cx="12" cy="12" r="3"/></svg>';
      consult.onclick=()=>{const target=consultationTarget();if(Number.isInteger(target))openFocus(target);};
    }
    historyActions.prepend(consult);
    syncCardConsultation(root);
    if(draw){drawActions.appendChild(draw);}
    let shuffle=root.querySelector('#relphiShuffleDeck');
    if(!shuffle){shuffle=document.createElement('button');shuffle.type='button';shuffle.id='relphiShuffleDeck';shuffle.textContent='Shuffle';shuffle.onclick=async()=>{if(repeatRiffle){repeatRiffle();return;}if(activeDraw||!canDraw())return;const input=optionsBridge()?.interactionInput?.();activeDraw=true;try{if(await openShuffleStage(optionsBridge()?.shuffle?.(input)))optionsBridge()?.acceptDeck?.();}finally{activeDraw=false;ensureBoardChrome(panel());}};}
    const drawSnap=currentSnapshot()||{},riffles=Number(drawSnap.rowShuffleCount)||0;
    shuffle.hidden=configuringCrafted()||openingKeyActive()||(freeMode&&freeDrawMethod==='physical');
    shuffle.disabled=riffles>=22||(activeDraw&&!repeatRiffle);
    shuffle.title='Riffle shuffle · '+riffles+' of 22';shuffle.setAttribute('aria-label',shuffle.title);
    drawActions.insertBefore(shuffle,draw||null);
    if(draw&&freeMode&&freeDrawMethod!=='physical')draw.disabled=optionsBridge()?.drawLimit?.()===0;
    let method=topActions.querySelector('[data-free-draw-method]');
    if(!method){method=document.createElement('select');method.className='relphi-free-draw-method';method.dataset.freeDrawMethod='';method.setAttribute('aria-label','Drawing method');method.innerHTML='<option value="digital">Digital</option><option value="physical">Manual</option>';method.addEventListener('change',()=>{freeDrawMethod=method.value;try{localStorage.setItem('relphiFreeDrawMethod',JSON.stringify(freeDrawMethod));}catch(_){}ensureBoardChrome(root);});}drawActions.prepend(method);
    method.value=freeDrawMethod;method.hidden=!freeMode||configuringCrafted();method.disabled=readingActive();

    let settingsPanel=boardDrawer.querySelector(':scope > .relphi-board-settings-panel');
    if(!settingsPanel){
      settingsPanel=document.createElement('section');
      settingsPanel.className='relphi-board-settings-panel';
      settingsPanel.setAttribute('aria-label','Drawing Board settings');
      settingsPanel.innerHTML='<div class="relphi-board-settings-body"></div>';
      bar.insertAdjacentElement('afterend',settingsPanel);
    }
    const left=bar.querySelector('.relphi-board-command-left');
    const activeMethod=selectedReadingMethod();
    bar.querySelectorAll('[data-reading-method]').forEach(button=>{
      const selected=button.dataset.readingMethod===activeMethod;
      button.setAttribute('aria-pressed',String(selected));
      button.disabled=readingActive();
    });
    bar.querySelector('#relphiConcludeReading')?.remove();
    const title=bar.querySelector('.relphi-board-command-title strong');
    if(title)title.textContent=READING_METHOD_TITLES[activeMethod]||'Drawing Board';
    if(draw)draw.hidden=configuringCrafted()||openingKeyActive();
    installDeckControl(root,draw,shuffle,freeMode);
    drawActions.hidden=[...drawActions.children].every(node=>node.hidden);
    if(clear){clear.hidden=!readingActive()||configuringCrafted();clear.disabled=!readingActive();}
    if(undo)undo.hidden=!freeMode||configuringCrafted();
    if(redo)redo.hidden=!freeMode||configuringCrafted();
    // Settings is an overlay: anchor it immediately below the command bar
    // without allowing it to participate in the board's vertical layout.
    const commandBottom=Math.max(0,bar.offsetTop+bar.offsetHeight);
    settingsPanel.style.setProperty('--relphi-settings-top',commandBottom+'px');

    reset.disabled=reset.hidden||!boardCanReset(root);

    [...root.querySelectorAll('.relphi-global-board-actions')].forEach(node=>node.remove());
    settingsPanel.hidden=!settingsOpen;
    if(!settingsOpen){boardConfigurationOpen=false;boardBackgroundMode='';}
    root.classList.toggle('relphi-settings-open',settingsOpen);
    installSettingsViewportGuard(root);
    if(settingsOpen){
      syncSettingsViewportHeight(root);
      requestAnimationFrame(()=>syncSettingsViewportHeight(root));
    }
    const settingsButton=bar.querySelector('#relphiBoardSettingsButton');
    if(settingsButton){
      settingsButton.setAttribute('aria-expanded',String(settingsOpen&&!configuringCrafted()));
      settingsButton.classList.toggle('is-active',settingsOpen&&!configuringCrafted());
    }
    syncDeckSpace(root);
    return settingsPanel;
  }

  function boardConfigurationAllowed(root=panel()) {
    if(!root||!settingsOpen)return false;
    if(settingsMode==='free')return true;
    return String(optionsSession?.path||persistedCraftedPath()||'')==='bespoke';
  }

  function renderBoardConfiguration(root=panel()) {
    const settingsPanel=ensureBoardChrome(root);
    const body=settingsPanel?.querySelector('.relphi-board-settings-body');
    if(!settingsPanel||!body)return;
    const drawer=settingsMode==='free' ? null : body.querySelector('.relphi-reading-options-drawer');
    const bespokeAppearanceHost=settingsMode==='crafted' && String(optionsSession?.path||persistedCraftedPath()||'')==='bespoke'
      ? drawer?.querySelector('.relphi-bespoke-appearance-host')
      : null;
    const host=settingsMode==='free'
      ? body.querySelector('.relphi-free-settings')
      : (bespokeAppearanceHost || drawer?.querySelector('.relphi-options-body'));
    if(!host)return;

    let section=host.querySelector(':scope > .relphi-board-configuration');
    if(!section){
      section=document.createElement('details');
      section.className='relphi-board-configuration relphi-appearance-disclosure';
      // Crafted Appearance is ordinary scrolling content. The Confirm/Cancel
      // commit bar remains outside .relphi-options-body and therefore static.
      if(settingsMode==='free'){
        const footer=host.querySelector('.relphi-board-settings-footer');
        if(footer)host.insertBefore(section,footer); else host.appendChild(section);
      }else{
        host.appendChild(section);
      }
    }
    const allowed=boardConfigurationAllowed(root);
    section.hidden=!allowed;
    if(section.hidden)return;
    section.open=!!boardConfigurationOpen;

    const snap=root.querySelector('#rowSnapEnabled');
    const snapMinus=root.querySelector('#rowSnapGridMinus');
    const snapValue=root.querySelector('#rowSnapGridValue');
    const snapPlus=root.querySelector('#rowSnapGridPlus');
    const rotate=root.querySelector('#rowRotationSnapEnabled');
    const rotateMinus=root.querySelector('#rowRotationSnapMinus');
    const rotateValue=root.querySelector('#rowRotationSnapValue');
    const rotatePlus=root.querySelector('#rowRotationSnapPlus');
    const resetLayout=root.querySelector('#resetCardRowLayout');
    const envelopeColor=root.querySelector('#rowEnvelopeColor');
    const tableColor=root.querySelector('#rowTableColor');
    const tableUpload=root.querySelector('#rowTableImageUpload');
    const tableFile=root.querySelector('#rowTableImageFile');
    const snapshot=currentSnapshot()||{};
    const visuallyShippedRed=!String(snapshot.rowTableImage||'')&&!String(snapshot.rowEnvelopeImage||'')&&String(snapshot.rowTableColor||'#7d1f28')==='#7d1f28'&&String(snapshot.rowEnvelopeColor||'#f3f0ea')==='#f3f0ea';
    const isShippedRed=visuallyShippedRed && !boardBackgroundMode;

    section.replaceChildren();
    const summary=document.createElement('summary');
    summary.textContent='Appearance';
    section.appendChild(summary);
    const content=document.createElement('div');
    content.className='relphi-appearance-body';
    section.appendChild(content);
    section.addEventListener('toggle',()=>{boardConfigurationOpen=section.open;},{once:true});

    syncTransformEditingAvailability(root);

    const controlGroup=document.createElement('div');
    controlGroup.className='relphi-board-configuration-group';
    controlGroup.innerHTML='<strong>Card controls</strong><label class="relphi-setting-toggle"><input type="checkbox" data-card-controls-master '+(cardControlsEnabled(root)?'checked':'')+'> Enable card controls</label><div class="relphi-control-toggles"></div>';
    controlGroup.querySelector('[data-card-controls-master]')?.addEventListener('change',event=>{writeCardControlsEnabled(event.target.checked,root);syncTransformEditingAvailability(root);renderBoardConfiguration(root);});
    const controlToggles=controlGroup.querySelector('.relphi-control-toggles');
    const locks=transformLocks();
    [['drag','Drag'],['rotation','Rotation'],['scale','Scale']].forEach(([key,label])=>{
      const row=document.createElement('label');
      row.innerHTML='<input type="checkbox" '+(locks[key]?'checked':'')+' '+(!cardControlsEnabled(root)?'disabled':'')+'> '+label;
      row.querySelector('input').addEventListener('change',event=>{
        const next=transformLocks();next[key]=event.target.checked;writeTransformLocks(next);syncTransformEditingAvailability(root);renderBoardConfiguration(root);
      });
      controlToggles.appendChild(row);
    });
    content.appendChild(controlGroup);

    const snaps=document.createElement('div');
    snaps.className='relphi-board-configuration-group';
    snaps.innerHTML='<strong>Snaps</strong>';
    const snapControl=(input,label,minus,value,plus)=>{
      const wrap=document.createElement('div');wrap.className='relphi-snap-control';
      const toggle=document.createElement('label');toggle.className='relphi-setting-toggle';
      if(input)toggle.appendChild(input);
      const text=document.createElement('span');text.textContent=label;toggle.appendChild(text);
      wrap.appendChild(toggle);
      const stepper=document.createElement('div');stepper.className='relphi-snap-stepper';
      [minus,value,plus].filter(Boolean).forEach(node=>stepper.appendChild(node));
      if(input&&!input.checked)stepper.hidden=true;
      wrap.appendChild(stepper);
      return wrap;
    };
    snaps.append(
      snapControl(snap,'Align',snapMinus,snapValue,snapPlus),
      snapControl(rotate,'Rotation',rotateMinus,rotateValue,rotatePlus)
    );
    if(resetLayout){
      resetLayout.textContent='Reset layout';
      resetLayout.title='Make all cards the same size and set them side by side.';
      resetLayout.setAttribute('aria-label','Reset layout. Make all cards the same size and set them side by side.');
      snaps.appendChild(resetLayout);
    }
    content.appendChild(snaps);

    const background=document.createElement('div');
    background.className='relphi-board-configuration-group relphi-board-background';
    background.innerHTML='<strong>Background</strong>';

    const presetRow=document.createElement('div');
    presetRow.className='relphi-background-preset-row';
    const redFelt=document.createElement('button');
    redFelt.type='button';
    redFelt.className='relphi-background-preset-swatch'+(isShippedRed?' is-active':'');
    redFelt.title='Red felt';
    redFelt.setAttribute('aria-label','Use red felt');
    redFelt.style.background='#7d1f28';
    redFelt.addEventListener('click',()=>{
      const bridge=optionsBridge(),snapShot=bridge?.capture?.();if(!bridge||!snapShot)return;
      snapShot.rowTableColor='#7d1f28';
      snapShot.rowTableImage='';
      snapShot.rowEnvelopeColor='#f3f0ea';
      snapShot.rowEnvelopeImage='';
      boardBackgroundMode='';
      bridge.restore(snapShot);
      setTimeout(()=>{ensureBoardChrome(root);renderBoardConfiguration(root);},0);
    });
    const redLabel=document.createElement('span');redLabel.textContent='Red felt';
    presetRow.append(redFelt,redLabel);
    background.appendChild(presetRow);

    {
      const mode=document.createElement('div');mode.className='relphi-background-mode';
      const activeMode=boardBackgroundMode || ((snapshot.rowTableImage||snapshot.rowEnvelopeImage)?'image':'color');
      mode.innerHTML='<button type="button" data-background-mode="color" class="'+(activeMode==='color'?'is-active':'')+'">Color</button><button type="button" data-background-mode="image" class="'+(activeMode==='image'?'is-active':'')+'">Image</button>';
      background.appendChild(mode);

      const rows=document.createElement('div');rows.className='relphi-background-targets';
      const addColorRow=(label,input)=>{
        const row=document.createElement('div');row.className='relphi-background-target-row';
        const labelNode=document.createElement('span');labelNode.textContent=label;
        const swatch=document.createElement('button');swatch.type='button';swatch.className='relphi-background-target-swatch';swatch.style.background=input?.value||'#fff';swatch.title='Choose '+label.toLowerCase()+' color';
        swatch.addEventListener('click',()=>input?.click());
        row.append(labelNode,swatch);
        if(input){input.hidden=true;row.appendChild(input);}
        rows.appendChild(row);
      };
      const addImageRow=(label,kind)=>{
        const row=document.createElement('div');row.className='relphi-background-target-row';
        const labelNode=document.createElement('span');labelNode.textContent=label;
        const swatch=document.createElement('button');swatch.type='button';swatch.className='relphi-background-target-swatch is-image';swatch.title='Choose '+label.toLowerCase()+' image';
        const image=kind==='board'?String(snapshot.rowTableImage||''):String(snapshot.rowEnvelopeImage||'');
        if(image)swatch.style.backgroundImage='url("'+image.replace(/"/g,'%22')+'")';
        swatch.addEventListener('click',()=>{
          if(kind==='board')tableUpload?.click();
          else{
            let file=section.querySelector('#relphiPlaceholderImageFile');
            if(!file){file=document.createElement('input');file.type='file';file.accept='image/*';file.hidden=true;file.id='relphiPlaceholderImageFile';section.appendChild(file);}
            file.onchange=()=>{
              const chosen=file.files?.[0];if(!chosen)return;
              const reader=new FileReader();
              reader.onload=()=>{const bridge=optionsBridge(),s=bridge?.capture?.();if(!bridge||!s)return;s.rowEnvelopeImage=String(reader.result||'');bridge.restore(s);rememberBoardImage(String(reader.result||''),chosen.name);setTimeout(()=>renderBoardConfiguration(root),0);};
              reader.readAsDataURL(chosen);file.value='';
            };
            file.click();
          }
        });
        row.append(labelNode,swatch);rows.appendChild(row);
      };
      if(activeMode==='color'){addColorRow('Board',tableColor);addColorRow('Placeholder',envelopeColor);}
      else{addImageRow('Board','board');addImageRow('Placeholder','placeholder');}
      background.appendChild(rows);

      const history=document.createElement('div');history.className='relphi-background-history';
      history.innerHTML='<span>History</span><div class="relphi-background-history-items"></div>';
      const items=history.querySelector('.relphi-background-history-items');
      if(activeMode==='color'){
        recentBoardColors().forEach(item=>{
          const chip=document.createElement('span');chip.className='relphi-history-chip';
          const sw=document.createElement('button');sw.type='button';sw.className='relphi-recent-color';sw.style.background=item.value;sw.title=item.value;
          sw.addEventListener('click',()=>{if(tableColor){tableColor.value=item.value;tableColor.dispatchEvent(new Event('input',{bubbles:true}));tableColor.dispatchEvent(new Event('change',{bubbles:true}));}rememberBoardColor(item.value);setTimeout(()=>renderBoardConfiguration(root),0);});
          const pin=document.createElement('button');pin.type='button';pin.className='relphi-history-pin';pin.textContent=item.pinned?'📌':'○';pin.title=item.pinned?'Unpin':'Keep';
          pin.addEventListener('click',()=>{rememberBoardColor(item.value,!item.pinned);renderBoardConfiguration(root);});
          chip.append(sw,pin);items.appendChild(chip);
        });
      }else{
        recentBoardImages().forEach(item=>{
          const chip=document.createElement('span');chip.className='relphi-history-chip';
          const sw=document.createElement('button');sw.type='button';sw.className='relphi-recent-image';sw.style.backgroundImage='url("'+item.data.replace(/"/g,'%22')+'")';sw.title=item.name||'Recent image';
          sw.addEventListener('click',()=>{const bridge=optionsBridge(),s=bridge?.capture?.();if(!bridge||!s)return;s.rowTableImage=item.data;bridge.restore(s);rememberBoardImage(item.data,item.name);setTimeout(()=>renderBoardConfiguration(root),0);});
          const pin=document.createElement('button');pin.type='button';pin.className='relphi-history-pin';pin.textContent=item.pinned?'📌':'○';pin.title=item.pinned?'Unpin':'Keep';
          pin.addEventListener('click',()=>{rememberBoardImage(item.data,item.name,!item.pinned);renderBoardConfiguration(root);});
          chip.append(sw,pin);items.appendChild(chip);
        });
      }
      if(items.children.length)background.appendChild(history);

      mode.querySelectorAll('[data-background-mode]').forEach(button=>button.addEventListener('click',()=>{boardBackgroundMode=button.dataset.backgroundMode;renderBoardConfiguration(root);}));
    }
    content.appendChild(background);

    tableColor?.addEventListener('change',()=>{rememberBoardColor(tableColor.value);setTimeout(()=>{ensureBoardChrome(root);renderBoardConfiguration(root);},0);},{once:true});
    envelopeColor?.addEventListener('change',()=>{rememberBoardColor(envelopeColor.value);setTimeout(()=>{ensureBoardChrome(root);renderBoardConfiguration(root);},0);},{once:true});
    tableFile?.addEventListener('change',()=>{
      const file=tableFile.files?.[0];if(!file)return;
      const reader=new FileReader();
      reader.addEventListener('load',()=>{boardBackgroundMode='image';rememberBoardImage(String(reader.result||''),file.name);setTimeout(()=>{ensureBoardChrome(root);renderBoardConfiguration(root);},80);},{once:true});
      reader.readAsDataURL(file);
    },{once:true});
  }

  function renderFreeSettings(root=panel()) {
    const settingsPanel=ensureBoardChrome(root);
    const body=settingsPanel?.querySelector('.relphi-board-settings-body');
    if(!settingsPanel||!body)return;
    body.querySelector('.relphi-reading-options-drawer')?.remove();
    body.querySelector('.relphi-free-settings')?.remove();
    const draft=freeSettingsSession?.draft || (freeSettingsSession={draft:freeSettingsDraftFromState()}).draft;
    const free=document.createElement('section');
    free.className='relphi-free-settings';
    draft.stickers=false;
    const prefs=freeSettingsSession.uiPrefs ||= drawUIPrefs();
    freeSettingsSession.cardBack ??= optionsBridge()?.cardBackChoice?.()||'classic';
    freeSettingsSession.descriptionLayers ??= optionsBridge()?.descriptionLayersEnabled?.()!==false;
    free.innerHTML=(craftedReadingActive()?'':'<div class="relphi-free-settings-fields"><label class="relphi-free-pack">Sub-pack<select id="relphiFreePack">'+packOptions(draft.pack||'full')+'</select></label>'+keywordDraftMarkup(draft)+'<div class="relphi-free-toggles"><label><input id="relphiFreeReversals" type="checkbox" '+(draft.reversals!==false?'checked':'')+'> Reversals</label><label><input id="relphiFreeRepeats" type="checkbox" '+(draft.repeats?'checked':'')+'> Repeats</label></div></div>')+'<div class="relphi-free-toggles"><label><input id="relphiFanPicker" type="checkbox" '+(prefs.fan?'checked':'')+' '+(draft.repeats?'disabled':'')+'> Fan Picker</label><label><input id="relphiDrawAnimations" type="checkbox" '+(prefs.animations?'checked':'')+'> Animations</label><label><input id="relphiDescriptionLayers" type="checkbox" '+(freeSettingsSession.descriptionLayers?'checked':'')+'> Description Layers</label></div><div class="relphi-board-settings-footer"><button type="button" id="relphiCancelFreeSettings">Cancel</button><button type="button" id="relphiConfirmFreeSettings" class="primary">Confirm</button></div>';
    const backs=document.createElement('label');backs.className='relphi-card-back-setting relphi-field';backs.innerHTML='<span id="relphiCardBackLabel">Card Back</span><select class="relphi-select" id="relphiCardBackChoice" aria-labelledby="relphiCardBackLabel"><option value="classic">Classic</option><option value="emblem">Emblem</option></select>';const backSelect=backs.querySelector('select');backSelect.value=freeSettingsSession.cardBack;backSelect.onchange=()=>{freeSettingsSession.cardBack=backSelect.value;};free.querySelector('.relphi-board-settings-footer').before(backs);
    if(!readingActive()&&currentSnapshot()?.rowDrawAudit){
      const surrender=document.createElement('button');surrender.type='button';surrender.id='relphiSurrenderDeck';surrender.textContent='Relinquish the Deck';surrender.title='Restore sequential order and upright orientation';
      surrender.onclick=()=>{if(!window.confirm('Relinquish the deck? Its accumulated order and orientations will be lost. Saved reading records are unchanged.'))return;if(optionsBridge()?.surrenderDeck?.()){settingsBaseline=currentSnapshot();showBoardToast('The deck has returned to sequential order.',{title:'Deck relinquished'});renderFreeSettings(root);}};
      free.querySelector('.relphi-board-settings-footer').prepend(surrender);
    }
    body.appendChild(free);
    renderBoardConfiguration(root);

    free.querySelector('#relphiFreePack')?.addEventListener('change',event=>{
      draft.pack=event.target.value||'full';
      if(draft.pack!=='tags'){draft.keywordTags=[];draft.keywordMatchMode='any';}
      renderFreeSettings(root);
    });
    const query=free.querySelector('#relphiKeywordQuery');
    query?.addEventListener('input',event=>renderKeywordMatches(free,draft,event.target.value,()=>renderFreeSettings(root)));
    free.querySelectorAll('input[name="relphiKeywordMode"]').forEach(input=>input.addEventListener('change',()=>{
      draft.keywordMatchMode=input.value==='all'?'all':'any';
      renderFreeSettings(root);
    }));
    free.querySelectorAll('[data-keyword-remove]').forEach(button=>button.addEventListener('click',()=>{
      draft.keywordTags=(draft.keywordTags||[]).filter(tag=>tag!==button.dataset.keywordRemove);
      renderFreeSettings(root);
    }));
    free.querySelector('#relphiFreeReversals')?.addEventListener('change',event=>{draft.reversals=event.target.checked;});
    free.querySelector('#relphiFreeRepeats')?.addEventListener('change',event=>{draft.repeats=event.target.checked;free.querySelector('#relphiFanPicker').disabled=draft.repeats;});
    if(readingActive())free.querySelectorAll('.relphi-free-settings-fields input,.relphi-free-settings-fields select').forEach(n=>n.disabled=true);
    free.querySelector('#relphiFanPicker')?.addEventListener('change',event=>{prefs.fan=event.target.checked;});
    free.querySelector('#relphiDrawAnimations')?.addEventListener('change',event=>{prefs.animations=event.target.checked;});
    free.querySelector('#relphiDescriptionLayers')?.addEventListener('change',event=>{freeSettingsSession.descriptionLayers=event.target.checked;});
    free.querySelector('#relphiCancelFreeSettings')?.addEventListener('click',()=>cancelBoardSettings(root));
    free.querySelector('#relphiConfirmFreeSettings')?.addEventListener('click',()=>confirmFreeSettings(root));
  }

  function renderBoardSettings(root=panel()) {
    const settingsPanel=ensureBoardChrome(root);
    if(!settingsPanel||!settingsOpen)return;
    setBoardMode(root,settingsMode==='crafted'?'referents':'board');
    if(settingsMode==='crafted'){
      settingsPanel.querySelector('.relphi-free-settings')?.remove();
      if(!optionsSession)beginOptionsSession();
      renderOptions(root);
    }else{
      optionsSession=null;
      renderFreeSettings(root);
    }
    ensureBoardChrome(root);
    renderBoardConfiguration(root);
    syncZoomToolbarVisibility(root);
  }

  function openBoardSettings(root=panel()) {
    if(!root)return;
    dismissReadingRecord(root);
    closeAttune();
    if(settingsOpen){if(configuringCrafted()){root.querySelector('.relphi-board-configuration summary')?.click();return;}cancelBoardSettings(root);return;}
    settingsMode='free';
    settingsOpen=true;
    ensureSettingsTransaction(root);
    renderBoardSettings(root);
    // The popover is anchored below the board command bar; bring its header
    // into view instead of opening a screen-covering modal at the scroll point.
    if(window.matchMedia('(max-width:700px)').matches){
      root.querySelector('.relphi-board-commandbar')?.scrollIntoView?.({block:'start',behavior:'instant'});
    }
  }



  function cancelBoardSettings(root=panel()) {
    if(!root)return;
    const baseline=settingsBaseline?.snapshot;
    const restoreDraft=configuringCrafted();
    optionsSession=null;
    freeSettingsSession=null;
    settingsBaseline=null;
    settingsOpen=false;
    boardConfigurationOpen=false;
    root.querySelector('.relphi-reading-options-drawer')?.remove();
    root.querySelector('.relphi-free-settings')?.remove();
    if(restoreDraft&&baseline)optionsBridge()?.restore?.(baseline);
    setBoardMode(root,craftedReadingActive()||boardHasCraftedStructure(root)?'crafted':'board');
    ensureBoardChrome(root);
    syncZoomToolbarVisibility(root);
  }

  function confirmFreeSettings(root=panel()) {
    if(!root||!freeSettingsSession)return;
    const draft=clone(freeSettingsSession.draft);
    if(freeSettingsSession.uiPrefs)writeDrawUIPrefs(freeSettingsSession.uiPrefs);
    optionsBridge()?.setCardBackChoice?.(freeSettingsSession.cardBack);
    if(typeof freeSettingsSession.descriptionLayers==='boolean')optionsBridge()?.setDescriptionLayersEnabled?.(freeSettingsSession.descriptionLayers);
    draft.stickers=false;
    if(!craftedReadingActive()&&!readingActive()){applyDrawSettings(draft);writeStickerVisibility(false);try{localStorage.setItem('relphiFreeDrawPreferences',JSON.stringify(draft));}catch(_){}}
    boardSetupConfirmed=true;

    settingsOpen=false;
    boardConfigurationOpen=false;
    settingsMode='free';
    optionsSession=null;
    freeSettingsSession=null;
    settingsBaseline=null;
    root.querySelector('.relphi-free-settings')?.remove();
    setBoardMode(root,craftedReadingActive()?'crafted':'board');
    ensureBoardChrome(root);
    syncZoomToolbarVisibility(root);
    showBoardToast('Drawing Board settings confirmed.',{title:'Drawing Board',duration:2600});
    setTimeout(()=>enhance(panel()),0);
  }

  function markSettingsConfirmed() {
    boardSetupConfirmed=true;
    settingsOpen=false;
    settingsBaseline=null;
    freeSettingsSession=null;
  }

  function beginOptionsSession() {
    if (optionsSession) return;
    const draft=cleanDraftForOptionsPath(draftFromState());
    draft.labels=[''];
    const path='bespoke';
    if(path==='bespoke' && !draft.templateId) draft.templateName='Unnamed Template';
    // Each Crafted path owns its own draft. Browsing a template must never
    // overwrite Bespoke questions; "Modify a copy" is the explicit bridge.
    const pathDrafts={};
    if(path)pathDrafts[path]=clone(draft);
    // Crafted opens directly into a fresh Bespoke draft; other paths keep their own drafts.
    optionsSession = { baseline:currentSnapshot(), draft, path, pathCollapsed:false, pathSeedDraft:cleanDraftForOptionsPath(draft), pathDrafts, building:{element:[],planet:[],aspect:[],sign:[],house:[],need:[]}, suggestions:[], suggestionPacks:[], surfaceSelected:{} };
  }
  function optionsStructuralChanged(session = optionsSession) {
    if (!session) return false;
    const base = session.baseline || {};
    const baseLayout = String(base.rowActiveLayout?.id || '');
    const draftLayout = session.draft.templateId || (baseLayout==='custom-active' ? 'custom-active' : '');
    const baseLabels = Array.isArray(base.shortListPositionLabels) ? base.shortListPositionLabels : [];
    const basePacks=baseLabels.map((_,index)=>String(base.rowPositionMeta?.[index]?.drawScope || base.rowActiveLayout?.positions?.[index]?.drawScope || ''));
    const draftPacks=(session.draft.positionPacks||[]).slice(0,session.draft.labels.length).map(value=>String(value||''));
    return draftLayout !== baseLayout || JSON.stringify(session.draft.labels) !== JSON.stringify(baseLabels) || JSON.stringify(draftPacks)!==JSON.stringify(basePacks);
  }

  function interruptedSacredReading(root=panel()) {
    return !!root&&readingActive();
  }

  function removeSacredResumeGate(root=panel()) {
    root?.querySelector('.relphi-sacred-resume-gate')?.remove();
    root?.classList.remove('relphi-awaiting-sacred-resume');
  }

  function resumeSacredReading(root=panel()) {
    if(!root)return false;
    removeSacredResumeGate(root);
    sacredResumeGateHandled=true;

    setBoardMode(root,craftedReadingActive()?'crafted':'board');
    syncZoomToolbarVisibility(root);
    enhance(root);
    if(openingKeyActive())window.RelphiCrowleyHarmonicBridge?.refresh?.();
    requestAnimationFrame(()=>requestAnimationFrame(zoomExtents));
    return true;
  }

  function finishSacredReading(root,choice='bottom',cut=0){
    if(!root||!readingActive())return false;
    const opening=openingKeyActive(),bridge=optionsBridge();
    if(!opening&&!bridge?.gatherDeck?.(choice,cut))return false;
    const record=bridge?.concludedRecord?.();
    if(!resetBoardGlobal(root,{openSettings:false,conclude:true}))return false;
    if(opening)window.RelphiCrowleyHarmonicBridge?.forgetSelections?.();
    if(record?.cards?.length)showReadingRecordPrompt(root,record);
    return true;
  }
  function closeConcludeMenu(menu){
    if(!menu)return;
    const toggle=menu.closest('.relphi-conclude-split')?.querySelector('[data-conclude-menu]');
    menu.remove();toggle?.setAttribute('aria-expanded','false');
  }
  function concludeSacredReading(root=panel(),forceMenu=false) {
    if(!root||!readingActive()||activeDraw)return false;
    const snap=currentSnapshot()||{};
    if(openingKeyActive()||!snap.rowDrawAudit)return finishSacredReading(root);
    const saved=safeLocalJson('relphiGatherChoice',null);
    if(!forceMenu&&['top','bottom','original'].includes(saved))return finishSacredReading(root,saved);
    const existing=root.querySelector('#relphiGatherCards');
    if(existing){closeConcludeMenu(existing);return false;}
    const menu=document.createElement('div');menu.id='relphiGatherCards';menu.className='relphi-conclude-flyout';menu.setAttribute('aria-label','Conclude options');
    menu.innerHTML='<label><input type="checkbox" data-gather-remember> Remember my choice</label><button type="button" data-gather="top">Return to top</button><button type="button" data-gather="bottom">Return to bottom</button><button type="button" data-gather="cut">Let me cut</button><button type="button" data-gather="original">Original order</button><div data-cut-controls hidden><label>Cut after <output></output><input type="range" aria-label="Cut position" min="0" max="'+snap.rowDrawDeck.length+'" value="'+Math.floor(snap.rowDrawDeck.length/2)+'"></label><button type="button" data-confirm-cut>Conclude</button></div>';
    const split=root.querySelector('.relphi-conclude-split');if(!split)return false;split.append(menu);split.querySelector('[data-conclude-menu]')?.setAttribute('aria-expanded','true');
    const remember=menu.querySelector('[data-gather-remember]');remember.checked=!!saved;
    remember.onchange=()=>{if(!remember.checked)try{localStorage.removeItem('relphiGatherChoice');}catch(_){}};
    const execute=(choice,cut=0)=>{try{if(remember.checked)localStorage.setItem('relphiGatherChoice',JSON.stringify(choice));else localStorage.removeItem('relphiGatherChoice');}catch(_){}closeConcludeMenu(menu);finishSacredReading(root,choice,cut);};
    const range=menu.querySelector('input[type=range]'),cut=menu.querySelector('[data-cut-controls]');const update=()=>{cut.querySelector('output').textContent=range.value+' cards';};range.oninput=update;update();
    menu.querySelectorAll('[data-gather]').forEach(button=>button.onclick=()=>{if(button.dataset.gather==='cut'){cut.hidden=false;range.focus();}else execute(button.dataset.gather);});
    menu.querySelector('[data-confirm-cut]').onclick=()=>execute('cut',Number(range.value));
    if(saved==='cut'&&!forceMenu){cut.hidden=false;range.focus();}
    else menu.querySelector('[data-gather]').focus();
    menu.addEventListener('keydown',event=>{if(event.key==='Escape'){closeConcludeMenu(menu);split.querySelector('[data-conclude-menu]')?.focus();}});
    return true;
  }

  function installSacredResumeGate(root=panel()) {
    if(!root||sacredResumeGateHandled||!interruptedSacredReading(root))return false;
    if(root.querySelector('.relphi-sacred-resume-gate'))return true;

    settingsOpen=false;
    optionsSession=null;
    root.querySelector('.relphi-reading-options-drawer')?.remove();
    root.querySelector('.relphi-free-settings')?.remove();
    root.classList.add('relphi-awaiting-sacred-resume');
    const gate=document.createElement('aside');
    gate.className='relphi-sacred-resume-gate relphi-panel';
    gate.setAttribute('role','dialog');
    gate.setAttribute('aria-modal','true');
    gate.setAttribute('aria-labelledby','relphiSacredResumeTitle');
    gate.innerHTML='<div class="relphi-sacred-resume-card">'+
      '<span class="relphi-eyebrow">Drawing Board</span>'+
      '<h3 id="relphiSacredResumeTitle">Sacred Reading Mode</h3>'+
      '<p>A Sacred Reading is already in progress.</p>'+
      '<div class="relphi-sacred-resume-actions">'+
        '<button type="button" class="relphi-button relphi-button--primary" data-sacred-reading-resume>Resume Sacred-Reading Mode</button>'+
        '<button type="button" class="relphi-button relphi-button--quiet" data-sacred-reading-conclude>Conclude</button>'+
      '</div>'+
    '</div>';
    root.appendChild(gate);
    gate.querySelector('[data-sacred-reading-resume]')?.addEventListener('click',()=>resumeSacredReading(root));
    gate.querySelector('[data-sacred-reading-conclude]')?.addEventListener('click',()=>concludeSacredReading(root));
    gate.querySelector('[data-sacred-reading-resume]')?.focus?.();
    return true;
  }

  function openBoard({ fit = true } = {}) {
    const root = panel();
    if (!root) return;
    boardOpen = true;
    root.hidden = false;
    const drawer = root.querySelector('.card-row-drawing-board');
    if (drawer) drawer.open = true;
    enhance(root);
    if (fit) { requestAnimationFrame(()=>requestAnimationFrame(zoomExtents)); setTimeout(zoomExtents, 180); }
  }

  function zoomInput(root = panel()) { return root?.querySelector('#rowZoom') || null; }
  function setZoomFromControl(value) {
    const input = zoomInput();
    if (!input) return;
    const limits=zoomLimits();
    const next = clamp(value, Number(input.min) || limits.min, Number(input.max) || limits.max);
    input.value = String(next);
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function nudgeZoom(delta) {
    const input = zoomInput();
    const current=Number(input?.value) || 1;
    setZoomFromControl(current * (delta < 0 ? 1/1.2 : 1.2));
  }

  function installPinchZoom(root) {
    const workspace = root?.querySelector('.card-row-workspace');
    if (!workspace || workspace.dataset.relphiPinchZoom === 'true') return;
    workspace.dataset.relphiPinchZoom = 'true';
    let pinching = false;
    let startDistance = 0;
    let startZoom = 1;
    let disabledCards = [];
    const control = () => zoomInput(root);
    const distance = touches => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx,dy);
    };
    const begin = event => {
      if(event.target.closest?.('.relphi-deck-fan-dialog,.relphi-felt-prompt'))return;
      if (event.touches.length !== 2) return;
      if (!viewportGesturesAllowed(root)) return;
      const input = control();
      if (!input) return;
      pinching = true;
      startDistance = distance(event.touches);
      startZoom = Number(input.value) || 1;
      disabledCards = Array.from(workspace.querySelectorAll('[draggable="true"],.card-row-item [data-row-card]')).map(node => {
        const wasDraggable = node.draggable;
        node.draggable = false;
        return [node,wasDraggable];
      });
      workspace.classList.add('relphi-is-pinching');
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const move = event => {
      if (!pinching || event.touches.length !== 2 || !startDistance) return;
      const input = control();
      if (!input) return;
      const limits=zoomLimits();
      const next = clamp(startZoom * (distance(event.touches) / startDistance), Number(input.min) || limits.min, Number(input.max) || limits.max);
      input.value = String(next);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const end = event => {
      if (!pinching || event.touches.length > 1) return;
      pinching = false;
      startDistance = 0;
      disabledCards.forEach(([node,wasDraggable]) => { if (node.isConnected) node.draggable = wasDraggable; });
      disabledCards = [];
      workspace.classList.remove('relphi-is-pinching');
      control()?.dispatchEvent(new Event('change',{bubbles:true}));
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    workspace.addEventListener('touchstart',begin,{capture:true,passive:false});
    workspace.addEventListener('touchmove',move,{capture:true,passive:false});
    workspace.addEventListener('touchend',end,{capture:true,passive:false});
    workspace.addEventListener('touchcancel',end,{capture:true,passive:false});
  }

  function renderedContentBounds(root) {
    const board=root?.querySelector('.card-row-board');
    const input=zoomInput(root);
    if (!board || !input) return {minX:0,minY:0,maxX:CARD_W,maxY:CARD_H};
    const currentZoom=Math.max(.0001,Number(currentSnapshot()?.rowZoom)||Number(input.value)||1);
    const boardRect=board.getBoundingClientRect();
    const rects=[];
    board.querySelectorAll(':scope > .card-row-item').forEach(item=>{
      const face=item.querySelector('.card-row-card-wrap,.card-row-drop-card') || item;
      const sticker=item.querySelector(':scope > .card-row-position-panel');
      [face,sticker].filter(Boolean).forEach(node=>{
        const rect=node.getBoundingClientRect();
        if (rect.width>0 && rect.height>0) rects.push(rect);
      });
    });
    const recursionLogo=board.querySelector(':scope > .relphi-recursion-logo-underlay');
    if (recursionLogo) {
      const rect=recursionLogo.getBoundingClientRect();
      if (rect.width>0 && rect.height>0) rects.push(rect);
    }
    if (!rects.length) return {minX:0,minY:0,maxX:CARD_W,maxY:CARD_H};
    return {
      minX:Math.min(...rects.map(rect=>(rect.left-boardRect.left)/currentZoom)),
      minY:Math.min(...rects.map(rect=>(rect.top-boardRect.top)/currentZoom)),
      maxX:Math.max(...rects.map(rect=>(rect.right-boardRect.left)/currentZoom)),
      maxY:Math.max(...rects.map(rect=>(rect.bottom-boardRect.top)/currentZoom))
    };
  }
  // The deck is a screen-space instrument on the felt, not a second board.
  // One rectangle allocator feeds both the existing board fit and the deck stage.
  function installDeckControl(root,draw,shuffle,freeMode){
    const workspace=root.querySelector('.card-row-workspace');
    if(!workspace||!draw)return;
    let dock=workspace.querySelector('.relphi-deck-control');
    const digital=!configuringCrafted()&&!openingKeyActive()&&!(freeMode&&freeDrawMethod==='physical');
    if(!digital){
      dock?.remove();draw.textContent='Draw';draw.title='Draw a card';draw.setAttribute('aria-label','Draw a card');return;
    }
    if(!dock){
      dock=document.createElement('section');dock.className='relphi-deck-control';dock.setAttribute('aria-label','Deck');
      const fan=document.createElement('button');fan.type='button';fan.id='relphiFanDeck';fan.textContent='Fan';fan.title='Fan the deck';fan.setAttribute('aria-label','Fan the deck');fan.onclick=()=>drawNextLogical(panel(),'fan');
      dock.append(fan);workspace.append(dock);
    }
    if(!draw.querySelector('img')){draw.replaceChildren();const img=document.createElement('img');img.alt='';img.draggable=false;draw.append(img);}
    const back=optionsBridge()?.cardBackPath?.();
    if(back&&draw.querySelector('img').getAttribute('src')!==back)draw.querySelector('img').src=back;
    draw.title='Draw the top card';draw.setAttribute('aria-label',draw.title);
    dock.append(draw,shuffle);
    const snapshot=currentSnapshot()||{},next=nextUndrawnNativeIndex(root)??currentCardCount(root);
    const meta=snapshot.rowPositionMeta?.[next]||snapshot.rowActiveLayout?.positions?.[next]||{};
    const available=optionsBridge()?.drawLimit?.(meta.drawScope||snapshot.rowDrawScope||'full')!==0;
    const complete=configuredPositionCount()>0&&nextUndrawnNativeIndex(root)==null;
    draw.disabled=!canDraw()||activeDraw||!available||complete;
    draw.setAttribute('aria-disabled',String(draw.disabled));
    dock.querySelector('#relphiFanDeck').disabled=draw.disabled||!!(meta.allowRepeats??snapshot.rowAllowRepeats);
    const remaining=snapshot.rowDrawAudit?(snapshot.rowDrawDeck?.length||0):Math.max(1,78-currentCardCount(root));
    dock.style.setProperty('--deck-thickness',Math.max(3,Math.min(18,remaining/78*18))+'px');
    dock.hidden=!!workspace.querySelector('.relphi-deck-fan-dialog,.relphi-felt-prompt');
  }
  function layoutDeckSpace(root=panel()){
    const workspace=root?.querySelector('.card-row-workspace');if(!workspace)return null;
    const dock=workspace.querySelector('.relphi-deck-control'),stage=workspace.querySelector('[data-deck-stage]');
    const W=workspace.clientWidth,H=workspace.clientHeight,g=START_EDGE_GUTTER+4;
    const usableH=Math.max(1,H-visibleToolbarHeight(root)-2*g-6);
    const narrow=W<650;
    const area={x:g,y:g,w:Math.max(1,W-2*g),h:usableH};
    if(!dock&&!stage)return {area,key:W+'x'+H+'|none'};
    const extent=narrow?Math.min(usableH*.72,stage?Math.max(236,usableH*.66):150):stage?Math.max(280,(W-3*g)*.54):148;
    const instrument=narrow?{x:g,y:g+usableH-extent,w:area.w,h:extent}:{x:g,y:g,w:extent,h:usableH};
    if(narrow)area.h=Math.max(1,usableH-extent-g);
    else{area.x=g+extent+g;area.w=Math.max(1,W-area.x-g);}
    if(dock){
      const width=Math.min(78,Math.max(52,(instrument.h-44)*500/866),instrument.w-44);
      const height=width*866/500;
      dock.style.setProperty('--deck-face-width',width+'px');
      dock.style.setProperty('--deck-face-height',height+'px');
      dock.style.left=(instrument.x+(instrument.w-width-44)/2)+'px';
      dock.style.top=(instrument.y+(instrument.h-height-44)/2)+'px';
      dock.hidden=!!workspace.querySelector('.relphi-deck-fan-dialog,.relphi-felt-prompt');
    }
    if(stage){
      Object.assign(stage.style,{inset:'auto',left:instrument.x+'px',top:instrument.y+'px',width:instrument.w+'px',height:instrument.h+'px'});
    }
    return {area,key:[W,H,visibleToolbarHeight(root),stage?'stage':'deck',area.x,area.y,area.w,area.h].join('|')};
  }
  function syncDeckSpace(root=panel(),motion=false){
    const layout=layoutDeckSpace(root);if(!layout||layout.key===deckSpaceKey)return Promise.resolve();
    const board=root.querySelector('.card-row-board'),from=board&&getComputedStyle(board).transform;
    zoomExtents();
    if(!motion||!board?.isConnected||!board.animate||!drawUIPrefs().animations||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
    const to=getComputedStyle(board).transform;
    if(from===to)return Promise.resolve();
    const animation=board.animate([{transform:from},{transform:to}],{duration:260,easing:'cubic-bezier(.2,.7,.2,1)'});
    animation.id='relphi-deck-viewport';return animation.finished.catch(()=>{});
  }
  function zoomExtents() {
    const root = panel();
    const workspace = root?.querySelector('.card-row-workspace');
    const bridge = optionsBridge();
    if (!root || !workspace || !bridge) return false;
    root.querySelector('.card-row-board')?.getAnimations?.().filter(animation=>animation.id==='relphi-deck-viewport').forEach(animation=>animation.cancel());
    bridge.reflowFreeCards?.();
    const snapshot = bridge.capture();
    const bounds = renderedContentBounds(root);
    const layout=layoutDeckSpace(root);if(!layout)return false;
    deckSpaceKey=layout.key;
    const {x,y,w:availableW,h:availableH}=layout.area;
    const contentW = Math.max(1,bounds.maxX-bounds.minX);
    const contentH = Math.max(1,bounds.maxY-bounds.minY);
    const limits=zoomLimits();
    const zoom = clamp(Math.min(availableW/contentW,availableH/contentH),limits.min,limits.max);
    snapshot.rowZoom = zoom;
    // Fit from the sacred board's upper-left corner instead of centering the spread
    // inside the remaining canvas. The tiny reveal is intentional: enough board to
    // register as a surface, without wasting the first view on empty gutter.
    snapshot.rowPanX = Math.round(x-bounds.minX*zoom);
    snapshot.rowPanY = Math.round(y-bounds.minY*zoom);
    return bridge.applyGeometry({rowZoom:snapshot.rowZoom,rowPanX:snapshot.rowPanX,rowPanY:snapshot.rowPanY});
  }

  function icon(kind) {
    if (kind === 'magnet') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v8a6 6 0 0 0 12 0V5h-4v8a2 2 0 0 1-4 0V5z"></path><path d="M6 9h4M14 9h4"></path></svg>';
    if (kind === 'picture') return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m4 17 5-5 4 4 2-2 5 5"></path></svg>';
    if (kind === 'fit') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"></path><path d="m3 8 5-5M21 8l-5-5M3 16l5 5M21 16l-5 5"></path></svg>';
    // Match the established Sky Chart download glyph (17px, 1.9-unit stroke).
    if (kind === 'download') return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v11m0 0-4-4m4 4 4-4M5 15v4h14v-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '';
  }

  function controlLabel(input, fallback) {
    const label = input?.closest('label');
    if (label) return label;
    const wrap = document.createElement('label');
    wrap.textContent = fallback + ' ';
    if (input) wrap.appendChild(input);
    return wrap;
  }

  function installPermanentControls(root) {
    const workspace = root.querySelector('.card-row-workspace');
    const toolbar = root.querySelector('.card-row-workspace-toolbar');
    const nativeOptions = root.querySelector('.card-row-more-options');
    if (!workspace || !toolbar || !nativeOptions) return;
    const zoom = root.querySelector('#rowZoom');
    const zoomValue = root.querySelector('#rowZoomValue');
    const snap = root.querySelector('#rowSnapEnabled');
    const snapMinus = root.querySelector('#rowSnapGridMinus');
    const snapValue = root.querySelector('#rowSnapGridValue');
    const snapPlus = root.querySelector('#rowSnapGridPlus');
    const rotate = root.querySelector('#rowRotationSnapEnabled');
    const rotateMinus = root.querySelector('#rowRotationSnapMinus');
    const rotateValue = root.querySelector('#rowRotationSnapValue');
    const rotatePlus = root.querySelector('#rowRotationSnapPlus');
    const resetLayout = root.querySelector('#resetCardRowLayout');
    const envelopeColor = root.querySelector('#rowEnvelopeColor');
    const tableColor = root.querySelector('#rowTableColor');
    const tableUpload = root.querySelector('#rowTableImageUpload');
    const tableReset = root.querySelector('#rowTableImageReset');
    toolbar.className = 'card-row-workspace-toolbar relphi-board-controller';
    toolbar.replaceChildren();
    const zoomRow = document.createElement('div');
    zoomRow.className = 'relphi-zoom-row';
    const zoomOut = document.createElement('button');
    zoomOut.type='button'; zoomOut.className='relphi-zoom-step'; zoomOut.textContent='−'; zoomOut.title='Zoom out'; zoomOut.setAttribute('aria-label','Zoom out');
    const zoomIn = document.createElement('button');
    zoomIn.type='button'; zoomIn.className='relphi-zoom-step'; zoomIn.textContent='+'; zoomIn.title='Zoom in'; zoomIn.setAttribute('aria-label','Zoom in');
    const fit = document.createElement('button');
    fit.type='button'; fit.id='zoomCardRowExtents'; fit.className='relphi-icon-button'; fit.innerHTML=icon('fit'); fit.title='Zoom Extents'; fit.setAttribute('aria-label','Zoom Extents');
    zoomOut.addEventListener('click',()=>nudgeZoom(-.08));
    zoomIn.addEventListener('click',()=>nudgeZoom(.08));
    fit.addEventListener('click',zoomExtents);
    zoomRow.appendChild(zoomOut);
    if (zoom) { zoom.classList.add('relphi-native-zoom'); zoomRow.appendChild(zoom); }
    if (zoomValue) zoomRow.appendChild(zoomValue);
    zoomRow.append(zoomIn,fit);
    // Snaps, background, and independent transforms now live in Settings.
    // Keep the zoom bar devoted to zoom itself.
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='relphi-tool-trigger relphi-viewport-toggle';
    const syncViewportControls=()=>{
      toggle.setAttribute('aria-expanded',String(viewportControlsExpanded));
      toggle.setAttribute('aria-label',viewportControlsExpanded?'Collapse pan and zoom':'Enable pan and zoom');
      toggle.title=viewportControlsExpanded?'Collapse pan and zoom':'Enable pan and zoom';
      toggle.innerHTML=viewportControlsExpanded?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 5 5M7 10h6M10 7v6"/></svg>';
      zoomRow.hidden=!viewportControlsExpanded;
    };
    toggle.addEventListener('click',()=>{viewportControlsExpanded=!viewportControlsExpanded;syncViewportControls();});
    toolbar.append(toggle,zoomRow);syncViewportControls();
    syncTransformEditingAvailability(root);
    nativeOptions.hidden = true;
    nativeOptions.setAttribute('aria-hidden','true');
    renderBoardConfiguration(root);
    syncZoomToolbarVisibility(root);
  }

  async function writeDrawingBoardClipboard(text) {
    const value=String(text || '').trim();
    if (!value) return false;
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(value); return true; } catch (_) {}
    }
    const area=document.createElement('textarea');
    area.value=value;
    area.setAttribute('readonly','');
    area.style.position='fixed';
    area.style.left='-9999px';
    area.style.top='0';
    document.body.appendChild(area);
    area.select();
    let copied=false;
    try { copied=document.execCommand('copy'); } catch (_) {}
    area.remove();
    return copied;
  }
  function readingTextEntryMarkup(entry,index) {
    const position=String(entry?.position || `Position ${index + 1}`).trim();
    const title=String(entry?.title || 'Card').trim();
    const reversed=!!entry?.reversed;
    const association=String(entry?.association || '').trim();
    const interpretation=String(entry?.interpretation || '').trim();
    return `<article class="relphi-reading-text-card${reversed ? ' is-reversed' : ''}">
      ${entry.thumbnail ? `<img class="relphi-summary-art" src="${escapeHtml(entry.thumbnail)}" alt="" width="36" height="62"${reversed?' style="rotate:180deg"':''}>` : ''}
      <p class="relphi-reading-text-position">${escapeHtml(position)}</p>
      <h3 class="relphi-reading-text-card-title"><button type="button" class="relphi-summary-focus" data-summary-focus="${entry.index}">${escapeHtml(title)}${reversed ? ' · reversed' : ''}</button>${ledgerBridge()?.connectedSkyMarkMarkup?.(entry.cardId,entry.skyHits)||''}</h3>
      ${association ? `<p class="relphi-reading-text-association">${escapeHtml(association)}</p>` : ''}
      ${interpretation ? `<p class="relphi-reading-text-interpretation">${escapeHtml(interpretation)}</p>` : ''}
      ${entry.skyHits?.length ? `<section class="relphi-reading-text-sky"><h3>Sky Connector</h3>${entry.skyHits.map(hit=>`<div class="relphi-reading-text-sky-hit"><p class="relphi-reading-text-association">${escapeHtml(hit.placement)}</p>${hit.referents.length?`<p class="relphi-reading-text-interpretation"><em>${escapeHtml(hit.referents.join(' · '))}</em></p>`:''}</div>`).join('')}</section>` : ''}
    </article>`;
  }
  function installReadingTextArea(root) {
    const workspace=root.querySelector('.card-row-workspace');
    if (!workspace) return;
    const entries=(ledgerBridge()?.drawingBoardReadingEntries?.() || []).map(entry=>({...entry,thumbnail:ledgerBridge()?.summaryArt?.(entry.index)||''}));
    let section=root.querySelector('#drawing-board-reading-text');
    const documentActions=root.querySelector('#drawing-board-document-actions');
    const anchor=documentActions||workspace;
    if (!section) {
      section=document.createElement('section');
      section.id='drawing-board-reading-text';
      section.className='relphi-board-reading-text';
      anchor.insertAdjacentElement('afterend',section);
    } else if (section.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement('afterend',section);
    }
    section.hidden=!entries.length;
    section.innerHTML=`<header>
      <div><strong>Reading Summary</strong><span>Question, card, correspondence, Sky Connector hits, and Relphi interpretation.</span></div>
    </header>
    <div class="relphi-reading-text-list">${entries.map(readingTextEntryMarkup).join('')}</div>`;
    section.querySelectorAll('[data-summary-focus]').forEach(button=>button.addEventListener('click',()=>openFocus(Number(button.dataset.summaryFocus))));
  }

  function installExportArea(root) {
    const workspace=root.querySelector('.card-row-workspace');
    const readingText=root.querySelector('#drawing-board-reading-text');
    if(!workspace||!readingText)return;

    // Document actions sit between the felt and Reading Text: close to the
    // document they act on, but outside the reading itself and away from Draw.
    let strip=root.querySelector('#drawing-board-document-actions');
    if(!strip){
      strip=document.createElement('section');
      strip.id='drawing-board-document-actions';
      strip.className='relphi-board-document-actions';
      workspace.insertAdjacentElement('afterend',strip);
    }else if(strip.previousElementSibling!==workspace){
      workspace.insertAdjacentElement('afterend',strip);
    }
    if(readingText.previousElementSibling!==strip)strip.insertAdjacentElement('afterend',readingText);

    const nativeExportIds=['snapshotCardRowArrangement','downloadRowHtml','downloadRowTextHtml','downloadRowJson','printCardRowImage'];
    const preservedExports=new Map(nativeExportIds.map(id=>[id,root.querySelector('#'+id)]).filter(([,node])=>!!node));
    preservedExports.forEach(node=>node.remove());

    root.querySelector('#drawing-board-post-export')?.remove();
    root.querySelector('.relphi-board-commandbar>.relphi-reading-text-actions')?.remove();

    strip.innerHTML='<div class="relphi-board-document-buttons"></div><small class="relphi-board-document-status" aria-live="polite"></small>';
    const actions=strip.querySelector('.relphi-board-document-buttons');
    const status=strip.querySelector('.relphi-board-document-status');

    const copy=document.createElement('button');
    copy.type='button';
    copy.className='relphi-board-document-button relphi-copy-reading';
    // Icon-only clipboard control; its action remains available through aria-label/title.
    copy.textContent='';
    copy.disabled=!(ledgerBridge()?.serializeDrawingBoardReading?.()||'').trim();
    copy.title='Copy the reading text';
    copy.setAttribute('aria-label','Copy the reading text');
    copy.addEventListener('click',async()=>{
      const serialized=ledgerBridge()?.serializeDrawingBoardReading?.()||'';
      const ok=await writeDrawingBoardClipboard(serialized);
      if(status)status.textContent=ok?'Copied.':'Copy failed.';
      if(ok){
        copy.textContent='Copied';
        window.setTimeout(()=>{if(copy.isConnected)copy.textContent='';},1200);
      }
    });
    actions.appendChild(copy);

    const take=(id,label,title)=>{
      const node=preservedExports.get(id)||root.querySelector('#'+id);
      if(!node)return null;
      node.hidden=false;
      node.removeAttribute('aria-hidden');
      node.textContent=label;
      node.title=title;
      node.setAttribute('aria-label',title);
      node.classList.remove('relphi-board-export-button');
      node.classList.add('relphi-board-document-button');
      actions.appendChild(node);
      return node;
    };
    const snapshotButton=take('snapshotCardRowArrangement','','Snapshot the current board arrangement at zoom extents');
    if(snapshotButton){
      snapshotButton.classList.add('relphi-board-snapshot-button');
      snapshotButton.innerHTML='<svg class="relphi-snapshot-icon" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><use href="relphi-icons.svg#relphi-snapshot"/></svg>';
    }
    if(snapshotButton && snapshotButton.dataset.relphiSnapshotBridgeBound!=='true'){
      snapshotButton.dataset.relphiSnapshotBridgeBound='true';
      snapshotButton.addEventListener('click',async event=>{
        const action=window.RelphiDrawingBoardSnapshot?.download;
        if(typeof action!=='function')return;
        // The button may have been relocated after tarot-app bound its native
        // listener. Own this click at the document-chrome layer so it cannot
        // become inert when that native render node is moved or replaced.
        event.preventDefault();
        event.stopImmediatePropagation();
        snapshotButton.disabled=true;
        if(status)status.textContent='Creating snapshot…';
        try{
          const ok=await action();
          if(status)status.textContent=ok===false?'Snapshot failed.':'Snapshot ready.';
        }catch(error){
          console.error('Drawing Board snapshot failed.',error);
          if(status)status.textContent='Snapshot failed: '+String(error?.message||error||'unknown error').replace(/\s+/g,' ').slice(0,120);
        }finally{
          if(snapshotButton.isConnected)snapshotButton.disabled=false;
        }
      },true);
    }
    const downloadButton=take('downloadRowHtml','','Download the reading as HTML with card art and text');
    if(downloadButton){
      downloadButton.classList.add('relphi-board-download-button');
      downloadButton.innerHTML=icon('download');
    }

    const journal=document.createElement('button');
    journal.type='button';
    journal.className='relphi-board-document-button relphi-board-journal-button';
    journal.textContent='Save';
    journal.disabled=true;
    journal.title='Save to Journal — coming soon';
    journal.setAttribute('aria-label','Save to Journal — coming soon');
    actions.appendChild(journal);

    // Copy is the sole text-copy action; these older export variants remain hidden.
    ['downloadRowTextHtml','downloadRowJson','printCardRowImage'].forEach(id=>{
      const node=preservedExports.get(id)||root.querySelector('#'+id);
      if(node){node.hidden=true;node.setAttribute('aria-hidden','true');}
    });
  }

  function packItems(){
    const built=[
      ['full','Full Pack'],['shown','Shown cards'],['uhn','Universal Human Needs'],['majors','Majors'],
      ['primordial-majors','Primordial Element Majors'],['planetary-majors','Planetary Majors'],['zodiac-majors','Zodiac Majors'],['aces','Aces'],['courts','Courts'],
      ['pips','Pips'],['decans','Decan pips'],['wands','Wands'],['cups','Cups'],['swords','Swords'],['pentacles','Pentacles / Disks'],['tags','Keywords / Tags']
    ];
    const custom=(window.RelphiCustomSubpacks?.all?.()||[]).map(pack=>['custom:'+pack.id,pack.name]);
    return [...built,...custom];
  }
  function packLabel(value){ return packItems().find(([id])=>id===value)?.[1] || value || 'Full Pack'; }
  function packOptions(value, {questionByQuestion=false} = {}) {
    const items=packItems();
    const prefix=questionByQuestion ? `<option value="question-by-question" ${value==='question-by-question'?'selected':''}>Question by question</option>` : '';
    return prefix+items.map(([id,label])=>`<option value="${escapeHtml(id)}" ${value===id?'selected':''}>${escapeHtml(label)}</option>`).join('');
  }
  function keywordDraftMarkup(draft) {
    if (draft.pack!=='tags') return '';
    const tags=Array.isArray(draft.keywordTags)?draft.keywordTags:[];
    const selected=tags.length ? '<div class="relphi-keyword-selected">'+tags.map(tag=>'<button type="button" data-keyword-remove="'+escapeHtml(tag)+'">'+escapeHtml(tag)+' ×</button>').join('')+'</div>' : '';
    const count=window.RELPHI_KEYWORD_SUBPACK_CONTEXT?.count?.(tags,draft.keywordMatchMode)||0;
    return '<div class="relphi-keyword-builder" aria-label="Keywords and Tags sub-pack"><label>Find tags<input id="relphiKeywordQuery" type="search" placeholder="Type a tag, e.g. prince" autocomplete="off"></label><div class="relphi-keyword-match-mode"><label><input type="radio" name="relphiKeywordMode" value="any" '+(draft.keywordMatchMode!=='all'?'checked':'')+'> Any</label><label><input type="radio" name="relphiKeywordMode" value="all" '+(draft.keywordMatchMode==='all'?'checked':'')+'> All</label></div><div id="relphiKeywordMatches" class="relphi-keyword-matches"><p>Type to find matching canonical tags.</p></div>'+selected+'<p id="relphiKeywordCount">'+(tags.length?count+' card'+(count===1?'':'s')+' in this sub-pack':'Choose one or more tags.')+'</p></div>';
  }
  function renderKeywordMatches(drawer,draft,query,rerender=null) {
    const host=drawer.querySelector('#relphiKeywordMatches'); if(!host) return;
    const matches=window.RELPHI_KEYWORD_SUBPACK_CONTEXT?.matches?.(query)||[];
    host.innerHTML=matches.length ? matches.map(tag=>'<label><input type="checkbox" data-keyword-choice value="'+escapeHtml(tag)+'" '+((draft.keywordTags||[]).includes(tag)?'checked':'')+'> '+escapeHtml(tag)+'</label>').join('') : '<p>'+(query?'No matching tags.':'Type to find matching canonical tags.')+'</p>';
    host.querySelectorAll('[data-keyword-choice]').forEach(input=>input.addEventListener('change',()=>{
      const set=new Set(draft.keywordTags||[]); input.checked?set.add(input.value):set.delete(input.value); draft.keywordTags=[...set];
      if(typeof rerender==='function')rerender();
      else renderOptions(drawer.closest('#shortListPanel')||panel());
    }));
  }

  function cardCountOptions(value) {
    const selected=Math.max(1,Math.min(12,Number(value)||1));
    return Array.from({length:12},(_,index)=>{
      const count=index+1;
      return '<option value="'+count+'" '+(count===selected?'selected':'')+'>'+count+' card'+(count===1?'':'s')+'</option>';
    }).join('');
  }
  function bespokeDefaultQuestionSettings(draft) {
    const pack=String(draft?.pack||'full');
    return {
      // New questions use the reading's baseline, never the last toolbar edit.
      pack:pack&&pack!=='question-by-question'?pack:'full',
      cardCount:1,
      linkTo:'',
      reversals:draft?.reversals!==false,
      repeats:!!draft?.repeats
    };
  }
  function normalizedBespokeQuestionSettings(draft,index) {
    const prior=draft?.positionSettings?.[index] || {};
    const defaults=bespokeDefaultQuestionSettings(draft);
    return {
      pack:prior.pack || draft?.positionPacks?.[index] || defaults.pack,
      cardCount:Math.max(1,Math.min(12,Number(prior.cardCount ?? defaults.cardCount)||1)),
      linkTo:String(prior.linkTo ?? defaults.linkTo ?? ''),
      reversals:prior.reversals ?? defaults.reversals,
      repeats:prior.repeats ?? defaults.repeats
    };
  }
  function bespokeQuestionsClipboardText(draft) {
    const labels=Array.isArray(draft?.labels)?draft.labels:[];
    return labels.map((label,index)=>{
      const settings=normalizedBespokeQuestionSettings(draft,index);
      const linkIndex=settings.linkTo===''?null:Number(settings.linkTo);
      const linkLabel=Number.isInteger(linkIndex)&&linkIndex>=0&&linkIndex<labels.length ? 'Question '+(linkIndex+1) : 'No link';
      return [
        (index+1)+'. '+String(label||'').trim(),
        '   Sub-pack: '+packLabel(settings.pack),
        '   Cards: '+settings.cardCount,
        '   Share card with: '+linkLabel,
        '   Reversals: '+(settings.reversals?'On':'Off'),
        '   Repeats: '+(settings.repeats?'On':'Off')
      ].join('\n');
    }).join('\n\n');
  }

  function labelsMarkup(labels,draft=null) {
    const rows=labels.length ? labels : [''];
    return rows.map((label,index)=>{
      const defaults=bespokeDefaultQuestionSettings(draft);
      const inherited=draft?normalizedBespokeQuestionSettings(draft,index):defaults;
      if(draft && !draft.positionSettings?.[index]){
        draft.positionSettings ||= [];
        draft.positionSettings[index]={
          pack:inherited.pack||'full',
          reversals:inherited.reversals!==false,
          repeats:!!inherited.repeats,
          cardCount:Math.max(1,Math.min(12,Number(inherited.cardCount)||1)),
          linkTo:String(inherited.linkTo??'')
        };
        draft.positionPacks ||= [];
        draft.positionPacks[index]=draft.positionSettings[index].pack;
      }
      return `<div class="relphi-label-row relphi-bespoke-question-row" data-label-row="${index}"><label class="relphi-question-select"><input type="checkbox" data-question-select="${index}" aria-label="Select question ${index+1} for editing"><span>${index+1}</span></label><div class="relphi-bespoke-question-main"><input type="text" value="${escapeHtml(label)}" ${index===0&&!label?'placeholder="Write your question…"':''} aria-label="Question ${index+1}" data-position-label="${index}"></div></div>`;
    }).join('');
  }
  function markQuestionEditCustom(drawer,draft) {
    if (draft.templateId) draft.basedOnTemplateId=draft.templateId;
    draft.templateId='';
    draft.templateName='Unnamed Template';
    const nameField=drawer.querySelector('#relphiTemplateName');
    if (nameField) nameField.value='Unnamed Template';
  }

  const REFERENT_ELEMENTS = {
    Fire:'action desire courage momentum and initiative',
    Water:'feeling attachment care memory and belonging',
    Air:'thought language interpretation choice and exchange',
    Earth:'body work money resources and practical reality'
  };
  const REFERENT_PLANETS = Object.fromEntries(
    Object.entries(window.RELPHI_SYMBOLIC_REFERENCE?.planets || {}).map(([name,record])=>[
      name,
      [record.principle,...(record.operations||[])].join(' ').toLowerCase()
    ])
  );
  const REFERENT_ASPECTS = {
    Conjunction:'what is operating together',
    Opposition:'what is pulling across an axis',
    Square:'what friction requires action',
    Trine:'what flows with little resistance',
    Sextile:'what opportunity can be developed',
    Quincunx:'what requires adjustment'
  };
  const REFERENT_SIGNS = {
    Aries:'initiation assertion courage and direct action',
    Taurus:'stability embodiment value and persistence',
    Gemini:'exchange language movement and multiplicity',
    Cancer:'care protection memory and belonging',
    Leo:'radiance heart creativity and sovereignty',
    Virgo:'discernment craft service and practical refinement',
    Libra:'relationship balance fairness and mutual recognition',
    Scorpio:'depth desire intimacy risk and transformation',
    Sagittarius:'meaning faith exploration study and horizon',
    Capricorn:'structure responsibility endurance and worldly form',
    Aquarius:'groups pattern distance invention and future orientation',
    Pisces:'imagination compassion surrender permeability and release'
  };
  const REFERENT_HOUSES = [
    'identity body and personal presence',
    'resources possessions value and material support',
    'communication learning siblings and the local environment',
    'home roots ancestry and private foundations',
    'creativity pleasure romance children and personal expression',
    'work routines health service and maintenance',
    'partnership contracts open conflict and direct others',
    'shared resources dependency debt loss inheritance and transformation',
    'belief study travel law meaning and worldview',
    'vocation public standing authority achievement and responsibility',
    'friends networks groups alliances hopes and collective participation',
    'retreat hidden conditions endings isolation and what operates out of view'
  ];
  const HOUSE_ORDINALS = ['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth'];
  const REFERENT_UNIVERSAL_HUMAN_NEEDS = ['Identity','Understanding','Affection','Subsistence','Protection','Participation','Freedom','Creation','Leisure'];
  const REFERENT_NEED_QUESTIONS = Object.freeze({
    Identity:[
      {text:'Is this more about who you know yourself to be or about how you are being recognized?',pack:'courts'},
      {text:'What area of life is asking loudest for a clearer sense of identity?',pack:'zodiac-majors'},
      {text:'What is the concrete form this identity question is taking?',pack:'pips'}
    ],
    Understanding:[
      {text:'Is this more about what you understand or about you being understood?',pack:'courts'},
      {text:'What area of life is asking loudest for understanding?',pack:'zodiac-majors'},
      {text:'What is the nature of the subject requiring understanding?',pack:'pips'}
    ],
    Affection:[
      {text:'Is this more about giving affection or about receiving it?',pack:'courts'},
      {text:'What area of life is asking loudest for affection?',pack:'zodiac-majors'},
      {text:'What is the nature of the bond or desire requiring affection?',pack:'pips'}
    ],
    Subsistence:[
      {text:'Is this more about what you need to sustain yourself or about what you are sustaining for others?',pack:'courts'},
      {text:'What area of life is asking loudest for material or bodily support?',pack:'zodiac-majors'},
      {text:'What is the concrete need requiring subsistence?',pack:'pips'}
    ],
    Protection:[
      {text:'Is this more about protecting yourself or about protecting someone or something else?',pack:'courts'},
      {text:'What area of life is asking loudest for protection?',pack:'zodiac-majors'},
      {text:'What is the nature of the threat or vulnerability requiring protection?',pack:'pips'}
    ],
    Participation:[
      {text:'Is this more about entering into participation or about being invited or received into it?',pack:'courts'},
      {text:'What area of life is asking loudest for participation?',pack:'zodiac-majors'},
      {text:'What is the concrete form of participation being asked of you?',pack:'pips'}
    ],
    Freedom:[
      {text:'Is this more about freeing yourself or about allowing someone or something else more freedom?',pack:'courts'},
      {text:'What area of life is asking loudest for freedom?',pack:'zodiac-majors'},
      {text:'What is the nature of the constraint requiring freedom?',pack:'pips'}
    ],
    Creation:[
      {text:'Is this more about what you are creating or about what wants to be created through you?',pack:'courts'},
      {text:'What area of life is asking loudest for creation?',pack:'zodiac-majors'},
      {text:'What is the nature of the thing asking to be created?',pack:'pips'}
    ],
    Leisure:[
      {text:'Is this more about making room for rest or about allowing yourself to enjoy what is already available?',pack:'courts'},
      {text:'What area of life is asking loudest for leisure?',pack:'zodiac-majors'},
      {text:'What concrete form of rest play or spaciousness is being asked for?',pack:'pips'}
    ]
  });
  const MODE_BY_PIP = {2:'Cardinal',3:'Cardinal',4:'Cardinal',5:'Fixed',6:'Fixed',7:'Fixed',8:'Mutable',9:'Mutable',10:'Mutable'};

  // Grammatical realizations of existing referent meanings, not additional symbolic definitions.
  // The planet supplies the operation; the house supplies the life context;
  // sign, element, aspect and need remain distinct semantic roles.
  const BLOCK_LANGUAGE = Object.freeze({
    planets: {
      Sun:['express who I am','expressing who I am'],
      Moon:['receive and incorporate feedback','receiving and incorporating feedback'],
      Mercury:['make sense of information and connections','making sense of information and connections'],
      Venus:['give and receive affection','giving and receiving affection'],
      Mars:['protect what matters and coordinate my efforts','protecting what matters and coordinating my efforts'],
      Jupiter:['contribute to the larger whole','contributing to the larger whole'],
      Saturn:['establish boundaries that preserve freedom','establishing boundaries that preserve freedom'],
      Uranus:['bring something new into being','bringing something new into being'],
      Neptune:['make room for leisure and release from obligation','making room for leisure and release from obligation'],
      Pluto:['work with what has been buried or outgrown','working with what has been buried or outgrown']
    },
    houses:['my body and personal presence','my possessions and material resources','my learning and everyday exchanges','my home and roots','my creative and personal life','my health and daily responsibilities','my partnerships and dealings with others','my shared resources and dependencies','my beliefs and understanding of the world','my vocation and public responsibilities','my friendships and wider community','the hidden or private parts of my life'],
    signs:{
      Aries:'with initiative and courage',Taurus:'with steadiness and attention to value',Gemini:'through exchange and exploration',Cancer:'with care and attention to belonging',Leo:'with creativity and confidence',Virgo:'with discernment and practical refinement',Libra:'with fairness and mutual recognition',Scorpio:'with attention to depth and vulnerability',Sagittarius:'through exploration and the search for meaning',Capricorn:'with structure and responsibility',Aquarius:'with attention to collective patterns and possibilities',Pisces:'with imagination and compassion'
    },
    elements:{Fire:'initiative and action',Water:'feelings and emotional attachments',Air:'thought and communication',Earth:'practical and material needs'},
    aspects:{
      Conjunction:'what is operating together',Opposition:'the competing demands on either side',Square:'the tension that calls for action',Trine:'what is already flowing readily',Sextile:'the opportunity I can develop',Quincunx:'what needs adjustment'
    }
  });
  function candidateQuestionsFromBlocks(blocks={}) {
    const {planet='',element='',sign='',aspect='',need='',mode=''}=blocks;
    const house=Number(blocks.house)||0;
    const p=BLOCK_LANGUAGE.planets[planet],h=BLOCK_LANGUAGE.houses[house-1],s=BLOCK_LANGUAGE.signs[sign],e=BLOCK_LANGUAGE.elements[element],a=BLOCK_LANGUAGE.aspects[aspect];
    if(need && !planet && !element && !sign && !aspect && !house && !mode && REFERENT_NEED_QUESTIONS[need]) return REFERENT_NEED_QUESTIONS[need].map(item=>item.text);
    const list=items=>items.filter(Boolean).join(' and ');
    const context=h?' in relation to '+h:'';
    const constraints=list([e,need?'my need for '+need.toLowerCase():'',a,mode?mode.toLowerCase()+' movement':'']);
    const extra=constraints?' while taking account of '+constraints:'';
    const finish=(q)=>q.replace(/\s+/g,' ').trim()+'?';
    const canonical=window.RELPHI_SYMBOLIC_REFERENCE?.planetQuestion?.(planet);
    if(p && !h && !s && !constraints && canonical){
      return [canonical,finish('What is affecting my ability to '+p[0]),finish('What practical step would help me '+p[0])];
    }
    if(p){
      const operation=p[0]+context+(s?' '+s:'')+extra;
      return [
        finish('What is affecting my ability to '+p[0]+context),
        finish('How can I '+operation),
        finish('What could change if I were better able to '+p[0]+context)
      ];
    }
    const topic=list([h,e,need?'my need for '+need.toLowerCase():'',a,mode?mode.toLowerCase()+' movement':''])||'this situation';
    const manner=s?' '+s:'';
    if(sign && topic==='this situation')return [
      finish('What should I understand about approaching this situation'+manner),
      finish('How can I respond to this situation'+manner),
      finish('What practical step would help me act'+manner)
    ];
    return [
      finish('What should I understand about '+topic),
      finish('How can I approach '+topic+manner),
      finish('What practical step would help me address '+topic+manner)
    ];
  }
  function buildingValues(session,field){
    const value=session.building[field.key];
    const selected=Array.isArray(value)?value:value?[String(value)]:[];
    return field.items.filter(item=>selected.includes(item.value));
  }
  function buildingHasSelection(session){return buildingFields().some(field=>buildingValues(session,field).length>0);}
  function buildingFocusMarkup(session){return buildingFields().flatMap(field=>buildingValues(session,field).map(item=>'<span class="relphi-building-focus-token">'+buildingDisplayMarkup(field,item)+'</span>')).join('<span aria-hidden="true">·</span>');}
  function buildingReferentSuggestions(session){
    const fields=buildingFields().map(field=>[field.key,buildingValues(session,field).map(item=>item.value)]);
    const size=Math.max(0,...fields.map(([,values])=>values.length));
    const seen=new Set(),result=[];
    // Preserve the established grammar, cover every selected symbol, and avoid
    // a Cartesian explosion. Shorter categories provide context cyclically.
    for(let i=0;i<size;i++){
      const b=Object.fromEntries(fields.map(([key,values])=>[key,values.length?values[i%values.length]:'']));
      const needOnly=b.need&&!b.element&&!b.planet&&!b.aspect&&!b.sign&&!b.house;
      const questions=candidateQuestionsFromBlocks(b);
      const pack=b.need?'uhn':b.planet?'planetary-majors':b.sign?'zodiac-majors':'full';
      questions.forEach((question,j)=>{if(!seen.has(question)){seen.add(question);result.push({question,pack:needOnly?REFERENT_NEED_QUESTIONS[b.need]?.[j]?.pack||pack:pack});}});
    }
    return result;
  }
  function suggestionMarkup(session, disabled=false) {
    const suggestions=Array.isArray(session.suggestions)?session.suggestions:[];
    const selectedCount=suggestions.filter((_,i)=>session.blockSelection?.[i]!==false).length;
    const heading='<header class="relphi-block-section-heading"><div><h3>Referents</h3><p>Include the questions you want to ask. Use the cog to change settings for checked questions.</p></div><span data-block-review-count aria-live="polite">'+selectedCount+' / '+suggestions.length+'</span></header>';
    const toolbar=questionSettingsBar(session.draft,{link:false,import:false,disabled});
    const off=disabled?' disabled':'';
    const focus='<div class="relphi-building-focus"><strong>Focus on these principles</strong><div data-building-focus-tokens class="relphi-building-focus-tokens">'+buildingFocusMarkup(session)+'</div><p>Consider these principles together. What are you inspired to ask?</p></div>';
    const author='<div class="relphi-building-author"><label for="relphiBuildingQuestion">Your question</label><div class="relphi-building-author-controls"><input id="relphiBuildingQuestion" type="text" placeholder="Write your question…" value="'+escapeHtml(session.blockQuestionText||'')+'"'+off+'><button type="button" id="relphiAddBuildingQuestion"'+off+'>Add</button>'+questionImportButtonMarkup(disabled)+'</div></div>';
    const help='<button type="button" id="relphiBuildQuestions"'+off+'>Surface referents</button>';
    return '<section class="relphi-suggestions-review" data-building-review'+(buildingHasSelection(session)?'':' hidden')+'>'+focus+author+help+(suggestions.length?heading+toolbar+
      '<div class="relphi-block-referent-list">'+suggestions.map((value,index)=>'<div class="relphi-question-edit-row"><label class="relphi-suggestion-row"><input type="checkbox" data-question-select="'+index+'" data-suggestion-use="'+index+'" '+(session.blockSelection?.[index]===false?'':'checked ')+(disabled?'disabled':'')+'><span>'+(index+1)+'</span><span class="relphi-suggestion-copy"><strong>'+escapeHtml(value)+'</strong><small>'+escapeHtml(packLabel(candidateSettings(session,'block:'+index+':'+value,session.suggestionPacks?.[index]||'full').pack))+'</small></span></label></div>').join('')+'</div>'+
      '':'')+'</section>';
  }
  function buildingFields(){
    return [
      ['element','Element',Object.keys(REFERENT_ELEMENTS)],
      ['planet','Planet',Object.keys(REFERENT_PLANETS)],
      ['aspect','Aspect',Object.keys(REFERENT_ASPECTS)],
      ['sign','Sign',Object.keys(REFERENT_SIGNS)],
      ['house','House',HOUSE_ORDINALS.map((name,index)=>[String(index+1),name+' House'])],
      ['need','Human need',REFERENT_UNIVERSAL_HUMAN_NEEDS]
    ].map(([key,label,items])=>({key,label,items:items.map(item=>Array.isArray(item)?{value:item[0],label:item[1]}:{value:item,label:item})}));
  }
  function buildingGlyphIdentity(key,value){
    if(key==='need'){
      // The Ledger's Venus-to-Earth interval identifies Earth with Subsistence.
      // The other needs use the planetary principles in the shared reference.
      if(value==='Subsistence')return 'Earth';
      return Object.entries(window.RELPHI_SYMBOLIC_REFERENCE?.planets||{}).find(([,entry])=>entry.principle===value)?.[0]||'';
    }
    return value;
  }
  function buildingSymbolMarkup(key,value){
    if(key==='house')return '<span data-building-house="'+escapeHtml(value)+'" aria-hidden="true"></span>';
    const glyph=buildingGlyphIdentity(key,value);
    return glyph?'<svg class="relphi-building-glyph" data-building-glyph="'+escapeHtml(glyph)+'" viewBox="-19 -19 38 38" aria-hidden="true"></svg>':'';
  }
  function boardChevron(direction){
    return '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><use href="'+escapeHtml(location.href.split('#')[0])+'#relphi-chevron-'+direction+'"/></svg>';
  }
  const BUILDING_PURPOSES=Object.freeze({element:'Feelings, passions, thoughts, resources',planet:'What is at work?',aspect:'How do things relate?',sign:'How is it expressed?',house:'What area of life?',need:'What needs to be met?'});
  const BUILDING_SIGN_NAMES=Object.freeze({Aries:'The Ram',Taurus:'The Bull',Gemini:'The Twins',Cancer:'The Crab',Leo:'The Lion',Virgo:'The Maiden',Libra:'The Scales',Scorpio:'The Scorpion',Sagittarius:'The Archer',Capricorn:'The Sea-Goat',Aquarius:'The Water-Bearer',Pisces:'The Fishes'});
  function buildingSymbolColor(key,value){
    const spec=window.RelphiSkyWheelSpec;
    const id=String(value).toLowerCase();
    if(key==='planet')return spec.PLANET_COLORS[id]||'';
    if(key==='aspect')return spec.ASPECT_COLORS[id]||'';
    if(key==='sign')return spec.COLORS[spec.SIGNS.indexOf(id)]||'';
    if(key==='house')return spec.COLORS[Number(value)-1]||'';
    if(key==='element')return spec.ELEMENT_COLORS[value]||'';
    return '';
  }
  function buildingDisplayMarkup(field,item){
    const vocab=window.RelphiPlacementVocab;
    const label=field.key==='house'?(vocab.house[Number(item.value)]||item.label):item.label;
    const referent=field.key==='planet'?vocab.planetShort[item.value.toLowerCase()]:
      field.key==='sign'?BUILDING_SIGN_NAMES[item.value]:
      field.key==='aspect'?vocab.aspect[item.value.toLowerCase()]:
      field.key==='element'?vocab.element[item.value]:'';
    const color=buildingSymbolColor(field.key,item.value);
    return '<span class="relphi-building-symbol"'+(color?' style="--building-symbol-color:'+escapeHtml(color)+'"':'')+'>'+buildingSymbolMarkup(field.key,item.value)+'</span><span class="relphi-building-copy"><span class="relphi-building-value">'+escapeHtml(field.key==='house'?vocab.capitalizeStart(label):label)+'</span>'+(referent?'<small>'+escapeHtml(vocab.capitalizeStart(referent))+'</small>':'')+'</span>';
  }
  function buildingControlsMarkup(session, disabled=false) {
    const fields=buildingFields();
    const count=fields.reduce((n,field)=>n+buildingValues(session,field).length,0);
    const active=session.buildingActiveCategory||'';
    const off=disabled?' disabled':'';
    return '<section class="relphi-building-picker"><header class="relphi-block-section-heading"><div><h3>Building Blocks</h3><p>Choose the principles relevant to your question.</p></div><span data-building-count aria-live="polite">'+count+' selected</span></header>'+
      '<div class="relphi-building-grid">'+fields.map((field,index)=>{
        const {key,label,items}=field,values=buildingValues(session,field).map(item=>item.value),open=key===active,panelId='relphiBuildingPalette-'+key;
        return '<button type="button" class="relphi-building-tile" data-building-tile="'+key+'" aria-expanded="'+open+'" aria-controls="'+panelId+'"'+off+' style="--building-row:'+(Math.floor(index/2)+1)+';--building-col:'+(index%2+1)+'"><span class="relphi-building-category-copy"><strong>'+escapeHtml(label)+'</strong><small>'+escapeHtml(BUILDING_PURPOSES[key])+'</small></span><span class="relphi-building-chip" data-building-chip'+(values.length?'':' hidden')+'>'+values.length+'</span>'+boardChevron('down')+'</button>'+
          '<div id="'+panelId+'" class="relphi-building-palette" data-building-palette="'+key+'" role="group" aria-label="'+escapeHtml(label)+' options"'+(open?'':' hidden')+'>'+items.map(item=>'<button type="button" data-building-option="'+escapeHtml(item.value)+'"'+(key==='house'?' aria-label="'+escapeHtml(item.label+': '+window.RelphiPlacementVocab.house[Number(item.value)])+'"':'')+' aria-pressed="'+values.includes(item.value)+'"'+off+'>'+buildingDisplayMarkup(field,item)+'</button>').join('')+'</div>';
      }).join('')+'<p class="relphi-building-empty" data-building-empty'+(active?' hidden':'')+'>Choose a category to explore its symbols.</p></div></section>';
  }
  function bindBuildingPickers(drawer,session){
    const fields=buildingFields();
    const update=()=>{
      const count=drawer.querySelector('[data-building-count]');
      if(count)count.textContent=fields.reduce((n,field)=>n+buildingValues(session,field).length,0)+' selected';
      for(const field of fields){
        const tile=drawer.querySelector('[data-building-tile="'+field.key+'"]'),palette=drawer.querySelector('[data-building-palette="'+field.key+'"]');
        if(!tile||!palette)continue;
        const open=session.buildingActiveCategory===field.key,values=buildingValues(session,field).map(item=>item.value),chip=tile.querySelector('[data-building-chip]');
        tile.setAttribute('aria-expanded',String(open));palette.hidden=!open;
        chip.hidden=!values.length;chip.textContent=values.length;
        palette.querySelectorAll('[data-building-option]').forEach(button=>button.setAttribute('aria-pressed',String(values.includes(button.dataset.buildingOption))));
        if(open)hydrateBoardGlyphs(palette);
      }
      const empty=drawer.querySelector('[data-building-empty]');if(empty)empty.hidden=!!session.buildingActiveCategory;
      const review=drawer.querySelector('[data-building-review]');
      if(review){review.hidden=!buildingHasSelection(session);const focus=review.querySelector('[data-building-focus-tokens]');if(focus){focus.innerHTML=buildingFocusMarkup(session);hydrateBoardGlyphs(focus);}}
    };
    fields.forEach(field=>{
      const tile=drawer.querySelector('[data-building-tile="'+field.key+'"]'),palette=drawer.querySelector('[data-building-palette="'+field.key+'"]');
      if(!tile||!palette)return;
      tile.addEventListener('click',()=>{session.buildingActiveCategory=session.buildingActiveCategory===field.key?'':field.key;update();});
      palette.querySelectorAll('[data-building-option]').forEach(button=>button.addEventListener('click',()=>{
        const value=button.dataset.buildingOption,values=buildingValues(session,field).map(item=>item.value);
        session.building[field.key]=values.includes(value)?values.filter(item=>item!==value):[...values,value];
        update();
      }));
    });
  }
  const PIP_NUMBER_BY_RANK = {Two:2,Three:3,Four:4,Five:5,Six:6,Seven:7,Eight:8,Nine:9,Ten:10};
  const SURFACE_DRAW_KEYS = ['primordial','ace','planet','sign','need','court','pip'];
  const SURFACE_QUESTIONS = Object.freeze({
    primordial:'Which primordial force?',
    ace:'What is taking root?',
    planet:'What is at work?',
    sign:'How is it showing up?',
    need:'What is needed?',
    court:'How is it being carried?',
    pip:'What form is it taking?'
  });
  const SURFACE_PACK_LABELS = Object.freeze({
    primordial:'Mother-letter Majors',
    ace:'Aces',
    planet:'Planetary Majors',
    sign:'Zodiac Majors',
    need:'Universal Human Needs',
    court:'Courts',
    pip:'Pips'
  });
  const SURFACE_PACK_BY_KIND = Object.freeze({
    primordial:'primordial-majors',
    ace:'aces',
    planet:'planetary-majors',
    sign:'zodiac-majors',
    need:'uhn',
    court:'courts',
    pip:'pips'
  });
  const SURFACE_INITIAL_PACKS = Object.freeze(SURFACE_DRAW_KEYS.map(kind=>SURFACE_PACK_BY_KIND[kind]).filter(Boolean));
  if (new Set(SURFACE_INITIAL_PACKS).size !== SURFACE_DRAW_KEYS.length) {
    console.warn('See What Surfaces initial probes must map one-to-one to dedicated sub-packs.');
  }
  function surfacePlanet(card) {
    return String(card?.astrology?.planet || '').split('/')[0].trim();
  }
  function surfacePipNumber(card) {
    const numeric=Number(card?.number);
    return numeric || PIP_NUMBER_BY_RANK[String(card?.rank || '')] || 0;
  }
  function surfacePrimordialElement(card) {
    return String(card?.astrology?.zodiac_range || card?.astrology?.element || '').trim();
  }
  function surfaceNeed(card) {
    return String(card?.relphi?.universal_human_needs?.need || '').trim();
  }
  function isPrincessPage(card) {
    return card?.card_type==='Court' && (String(card?.rank||'').toLowerCase()==='princess' || String(card?.rws_rank||'').toLowerCase()==='page');
  }
  function surfaceCourtFormula(card) {
    return String(card?.elemental_formula || [card?.rank_element,card?.element].filter(Boolean).join(' of ') || '').trim();
  }
  function selectedSurfaceKinds(session) {
    const selected=session?.surfaceSelected || {};
    return SURFACE_DRAW_KEYS.filter(kind=>!!selected[kind]);
  }
  function surfaceChoicesMarkup(session, disabled=false) {
    const selected=session.surfaceSelected || (session.surfaceSelected={});
    const selectedCount=SURFACE_DRAW_KEYS.filter(kind=>!!selected[kind]).length;
    const allSelected=selectedCount===SURFACE_DRAW_KEYS.length;
    return '<div class="relphi-surface-question-choices" role="group" aria-label="Question types">'+
      '<label class="relphi-surface-select-all"><input type="checkbox" data-surface-select-all '+(allSelected?'checked ':'')+(disabled?'disabled':'')+'><span><strong>Select all '+SURFACE_DRAW_KEYS.length+'</strong><small>One probe from every See What Surfaces sub-pack</small></span></label>'+
      SURFACE_DRAW_KEYS.map(kind=>'<label class="relphi-surface-question-choice"><input type="checkbox" data-surface-choice="'+kind+'" '+(selected[kind]?'checked ':'')+(disabled?'disabled':'')+'><span><strong>'+escapeHtml(SURFACE_QUESTIONS[kind])+'</strong><small>'+escapeHtml(SURFACE_PACK_LABELS[kind])+'</small></span></label>').join('')+
      '</div><p class="relphi-surface-choice-note">Choose each kind of question you agree to ask. The initial set has one dedicated probe for each of the '+SURFACE_DRAW_KEYS.length+' See What Surfaces sub-packs.</p>';
  }
  function prepareSurfaceDraft(session) {
    const kinds=selectedSurfaceKinds(session);
    if (!kinds.length) return false;
    if(!['digital','physical'].includes(session?.sacredCardSource))session.sacredCardSource='digital';
    const draft=session.draft;
    draft.labels=kinds.map(kind=>SURFACE_QUESTIONS[kind]);
    draft.positionPacks=kinds.map(kind=>SURFACE_PACK_BY_KIND[kind]||'');
    draft.templateId='';
    draft.basedOnTemplateId='';
    draft.templateName='See What Surfaces';
    return true;
  }
  function suggestionsFromSurface(session) {
    const draws=session.surfaceDraws || {};
    const result=[];
    // The first See What Surfaces cards are probes drawn from deliberately
    // narrow packs. Once a probe surfaces a referent, its derived question is a
    // new experiment and must not inherit that probe's pack. Re-open the answer
    // space to the Full Pack unless a future derivation explicitly supplies a
    // principled answer scope of its own.
    const push=(kind,text,pack='full')=>{
      const clean=String(text||'').replace(/\s+/g,' ').trim();
      if(clean) result.push({text:clean,pack,sourceKind:kind,derivedFromPack:SURFACE_PACK_BY_KIND[kind]||''});
    };
    const primordial=surfacePrimordialElement(draws.primordial);
    if (primordial) push('primordial','What does the primordial '+primordial+' principle reveal about this matter?');
    if (draws.ace?.element) push('ace','What is taking root materially through '+draws.ace.element+'?');
    const planet=surfacePlanet(draws.planet);
    if (planet) push('planet','What is '+planet+' asking me to understand about this matter?');
    const sign=String(draws.sign?.astrology?.sign||'').trim();
    if (sign) push('sign','How is '+sign+' shaping the way this situation is being expressed?');
    const need=surfaceNeed(draws.need);
    if (need) push('need','What does the unmet need for '+need+' ask me to recognize?');
    if (draws.court) {
      const formula=surfaceCourtFormula(draws.court);
      push('court',isPrincessPage(draws.court)
        ? 'What is ready to become tangible through '+formula+'?'
        : 'How is '+formula+' carrying this situation?');
    }
    if (draws.pip) {
      const number=surfacePipNumber(draws.pip);
      const form=[draws.pip.element,HOUSE_ORDINALS[number-1] ? HOUSE_ORDINALS[number-1]+' House' : '',MODE_BY_PIP[number]||''].filter(Boolean).join(' · ');
      push('pip','What form is this taking through '+form+'?');
    }
    return result.slice(0,MAX_POSITIONS);
  }
  const ASTRO_SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const ASTRO_MODES=['Cardinal','Fixed','Mutable'];
  const ASTRO_ELEMENTS=['Fire','Earth','Air','Water'];
  const ASTRO_DECAN_CARDS=[
    ['two_of_wands','three_of_wands','four_of_wands'],['five_of_pentacles','six_of_pentacles','seven_of_pentacles'],['eight_of_swords','nine_of_swords','ten_of_swords'],
    ['two_of_cups','three_of_cups','four_of_cups'],['five_of_wands','six_of_wands','seven_of_wands'],['eight_of_pentacles','nine_of_pentacles','ten_of_pentacles'],
    ['two_of_swords','three_of_swords','four_of_swords'],['five_of_cups','six_of_cups','seven_of_cups'],['eight_of_wands','nine_of_wands','ten_of_wands'],
    ['two_of_pentacles','three_of_pentacles','four_of_pentacles'],['five_of_swords','six_of_swords','seven_of_swords'],['eight_of_cups','nine_of_cups','ten_of_cups']
  ];
  function astrologyPayloadRecords(payload) {
    const source=payload?.placements||payload?.positions||payload?.points||payload?.bodies||{};
    return Object.entries(source).map(([key,item])=>{
      if(key.startsWith('_')||!item||typeof item!=='object'||Array.isArray(item))return null;
      let lon=item.longitude==null||item.longitude===''?NaN:Number(item.longitude),signIndex=ASTRO_SIGNS.findIndex(s=>s.toLowerCase()===String(item.sign||item.zodiac||'').toLowerCase());
      if(!Number.isFinite(lon)&&signIndex>=0)lon=signIndex*30+Number(item.degree||item.degrees||0)+Number(item.minute||item.minutes||0)/60;
      if(!Number.isFinite(lon))return null;lon=((lon%360)+360)%360;if(signIndex<0)signIndex=Math.floor(lon/30);
      const degree=Number.isFinite(Number(item.degree??item.degrees))?Number(item.degree??item.degrees):lon%30;
      const body=String(item.name||item.label||item.body||item.planet||key),retrograde=Boolean(item.retrograde||item.isRetrograde||String(item.motion||'').toLowerCase()==='retrograde');
      return {key,body,lon,signIndex,sign:ASTRO_SIGNS[signIndex],degree,decan:Math.min(2,Math.floor(degree/10)),mode:ASTRO_MODES[signIndex%3],element:ASTRO_ELEMENTS[signIndex%4],retrograde};
    }).filter(Boolean);
  }
  function astrologySkyEvidence(payload,skyName,skySlot) {
    const records=astrologyPayloadRecords(payload),out=[],add=(kind,id,value,count=1,detail='',extra={})=>out.push({kind,id:skySlot+':'+id,value,count,detail,sky:skyName,skySlot,...extra});
    records.forEach(r=>{
      add('placement','placement:'+r.key,r.body+' in '+r.sign,1,r.sign+' '+r.degree.toFixed(1)+'°',{subjectId:skySlot+':'+r.key,planet:r.body,sign:r.sign});
      const condition=window.RELPHI_SYMBOLIC_REFERENCE?.traditionalCondition?.(r.body,r.sign);
      if(condition&&(condition.statuses.length||window.RELPHI_SYMBOLIC_REFERENCE?.traditionalProfile?.(r.body))){
        add('planet-relationship','relationship:'+r.key,r.body+' in '+r.sign,1,[condition.host,condition.mode,condition.element,condition.statuses.join(' + ')||'guest'].filter(Boolean).join(' · '),{subjectId:skySlot+':'+r.key,planet:r.body,sign:r.sign,condition,retrograde:r.retrograde});
      }
    });
    const by=(field)=>{const m=new Map();records.forEach(r=>m.set(r[field],(m.get(r[field])||0)+1));return m};
    [['sign',by('sign')],['mode',by('mode')],['element',by('element')],['decan',by('decan')]].forEach(([kind,map])=>[...map].filter(([,n])=>n>=3).forEach(([v,n])=>add('sky-'+kind,kind+':'+v,kind==='decan'?'Decan '+(Number(v)+1):String(v),n)));
    const p=payload?.placements||payload?.positions||payload?.points||payload?.bodies||{};
    Object.entries(p).forEach(([key,item])=>{if(!item||typeof item!=='object')return;const house=Number(item.house??item.houseNumber);if(Number.isInteger(house)&&house>=1&&house<=12)add('house','house:'+key,'House '+house,1,String(item.name||item.label||key),{subjectId:skySlot+':'+key})});
    const aspects=Array.isArray(payload?.aspects)?payload.aspects:[],configs=Array.isArray(payload?.configurations)?payload.configurations:[];
    aspects.forEach((x,i)=>add('aspect','aspect:'+i,String(x.label||x.name||x.type||'Aspect'),1,String(x.participants||x.bodies||'')));
    configs.forEach((x,i)=>add('configuration','configuration:'+i,String(x.label||x.name||x.type||'Configuration'),Number(x.count)||1,String(x.participants||x.bodies||'')));
    return out;
  }
  function astrologyCardHits(payload,skySlot) {
    if(window.RelphiSkyCardHits?.analyzePayload)return window.RelphiSkyCardHits.analyzePayload(payload);
    const cards=Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[],map=new Map(),add=(card,reason,subjectId)=>{
      if(!card)return;const id=card.card_id||card.stable_symbol_id;if(!id)return;const hit=map.get(id)||{id,name:card.name||card.systems?.golden_dawn_rws?.display_name||id,arcana:card.arcana||'',count:0,reasons:[],subjectIds:[]};hit.count++;hit.reasons.push(reason);hit.subjectIds.push(subjectId);map.set(id,hit);
    };
    const split=v=>String(v||'').split(',').map(x=>x.trim()),majorFor=(field,value)=>cards.find(card=>card.arcana==='Major'&&split(card.astrology?.[field]).includes(value));
    astrologyPayloadRecords(payload).forEach(r=>{add(majorFor('sign',r.sign),r.body+' in '+r.sign,skySlot+':'+r.key);add(cards.find(card=>(card.card_id||card.stable_symbol_id)===ASTRO_DECAN_CARDS[r.signIndex]?.[r.decan]),r.body+' in '+r.sign+' decan '+(r.decan+1),skySlot+':'+r.key);});
    return [...map.values()].sort((a,b)=>b.count-a.count);
  }
  function astrologyPatterns(payload,skySlot) {
    const records=astrologyPayloadRecords(payload),patterns=[],countBy=key=>records.reduce((m,r)=>(m[r[key]]=(m[r[key]]||0)+1,m),{});
    [['sign','sign'],['mode','mode'],['element','element'],['decan','decan']].forEach(([key,type])=>Object.entries(countBy(key)).filter(([,n])=>n>=3).forEach(([value,n])=>patterns.push({type,value:type==='decan'?'Decan '+(Number(value)+1):value,count:n,score:n+(type==='sign'?2:type==='mode'?1:0),subjectIds:records.filter(r=>String(r[key])===String(value)).map(r=>skySlot+':'+r.key)})));
    const sorted=records.slice().sort((a,b)=>a.lon-b.lon);for(let i=0;i<sorted.length;i++){const cluster=[sorted[i]];for(let j=i+1;j<sorted.length;j++){const d=Math.min(Math.abs(sorted[j].lon-sorted[i].lon),360-Math.abs(sorted[j].lon-sorted[i].lon));if(d<=10)cluster.push(sorted[j])}if(cluster.length>=3)patterns.push({type:'cluster',value:cluster.map(r=>r.body).join(' · '),count:cluster.length,score:cluster.length+2,subjectIds:cluster.map(r=>skySlot+':'+r.key)})}
    const cfg=payload?.configurations||payload?.aspectConfigurations||payload?.patterns?.configurations||[];
    // Consume canonical explicit vertex/edge IDs only; never parse prose
    // labels or infer aspects from a configuration name.
    const placementKeys=new Set(records.map(r=>r.key));
    const localId=id=>{
      if(typeof id!=='string')return null;
      if(placementKeys.has(id))return skySlot+':'+id;
      if(id.startsWith(skySlot+':')&&placementKeys.has(id.slice(2)))return id;
      // A stored single-sky payload can retain its original A label.
      if(id.startsWith('A:')&&placementKeys.has(id.slice(2)))return skySlot+':'+id.slice(2);
      return null;
    };
    (Array.isArray(cfg)?cfg:[]).forEach((x,i)=>{
      const vertices=Array.isArray(x.vertices)?x.vertices.map(localId):[];
      const edges=Array.isArray(x.edges)?x.edges.map(e=>({left:localId(e.left),right:localId(e.right),aspect:e.aspect,entailed:e.entailed===true})):[];
      const graph=vertices.length&&vertices.every(Boolean)&&edges.length&&edges.every(e=>e.left&&e.right&&e.aspect)?{type:x.type,vertices,edges}:null;
      const subjectIds=graph?vertices:[];
      patterns.push({type:'configuration',instanceId:skySlot+':'+String(x.key||i),value:String(x.name||x.type||x.label||'Configuration'),count:vertices.length||Number(x.members?.length||x.points?.length||3),score:7,subjectIds,graph});
    });
    return patterns.sort((a,b)=>b.score-a.score||b.count-a.count).filter((p,i,a)=>a.findIndex(q=>p.instanceId?q.instanceId===p.instanceId:q.type===p.type&&q.value===p.value)===i);
  }
  function astrologyEvidenceKey(item){return item.kind+':'+String(item.id||item.value||'').toLowerCase()}
  function astrologyQuestionSuggestions(analysis,enabledKeys) {
    if(!window.RelphiSynthesis)throw new Error('The shared synthesis engine is unavailable.');
    const synthesis=window.RelphiSynthesis.synthesize(analysis,{enabledKeys,reference:window.RELPHI_SYMBOLIC_REFERENCE,limit:16});
    analysis.synthesis=synthesis;
    return synthesis.questions;
  }
  function astrologyAnalyzeResolved(skyA,skyB) {
    const perSky=[skyA,skyB].filter(Boolean).map((sky,index)=>{const slot=index?'B':'A',name=sky.name||('Sky '+slot);return {slot,name,hits:astrologyCardHits(sky,slot),patterns:astrologyPatterns(sky,slot),skyEvidence:astrologySkyEvidence(sky,name,slot)}});
    const hits=new Map(),patternMap=new Map();perSky.forEach(s=>{s.hits.forEach(h=>{const x=hits.get(h.id)||{...h,count:0,reasons:[],subjectIds:[]};x.count+=h.count;x.reasons.push(...h.reasons);x.subjectIds=[...new Set([...x.subjectIds,...(h.subjectIds||[])])];hits.set(h.id,x)});s.patterns.forEach(p=>{const key=p.instanceId||p.type+':'+p.value,x=patternMap.get(key)||{...p,count:0,skies:[],subjectIds:[]};x.subjectIds=[...new Set([...x.subjectIds,...(p.subjectIds||[])])];x.count+=(Number(p.count)||0);x.score=Math.max(Number(x.score)||0,Number(p.score)||0);if(!x.skies.includes(s.name))x.skies.push(s.name);patternMap.set(key,x)})});const patterns=[...patternMap.values()].sort((a,b)=>(b.count||0)-(a.count||0));
    const hitList=[...hits.values()].sort((a,b)=>b.count-a.count),cards=Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[],cardById=new Map(cards.map(card=>[card.card_id||card.stable_symbol_id,card])),tagCounts=new Map(),rulerCounts=new Map(),polarity={Active:0,Passive:0},ignoreTags=new Set(['active','passive','sign','zodiac template','yin arc (libra through pisces)','yang arc (aries through virgo)']);
    const polaritySign=(polarity)=>{const total=polarity.Active+polarity.Passive;if(!total||polarity.Active===polarity.Passive)return null;const winner=polarity.Active>polarity.Passive?'Active':'Passive',share=polarity[winner]/total,excess=share-.5,index=Math.min(5,Math.floor(excess/(.5/6))),signs=winner==='Active'?['Aries','Gemini','Leo','Libra','Sagittarius','Aquarius']:['Taurus','Cancer','Virgo','Scorpio','Capricorn','Pisces'];return {winner,share,excess,index,sign:signs[index],total}};
    hitList.forEach(hit=>{const card=cardById.get(hit.id);if(!card)return;const weight=Math.max(1,Number(hit.count)||1);(card.tags||[]).forEach(tag=>{const key=String(tag).trim(),lower=key.toLowerCase();if(lower==='active')polarity.Active+=weight;else if(lower==='passive')polarity.Passive+=weight;if(!ignoreTags.has(lower))tagCounts.set(key,(tagCounts.get(key)||0)+weight)});if(!(card.tags||[]).some(tag=>['active','passive'].includes(String(tag).toLowerCase()))&&card.polarity&&polarity[card.polarity]!=null)polarity[card.polarity]+=weight;[card.astrology?.planet,card.astrology?.sign_ruler,card.astrology?.decan_ruler].filter(Boolean).forEach(ruler=>rulerCounts.set(ruler,(rulerCounts.get(ruler)||0)+weight))});
    const ranked=map=>[...map].map(([value,count])=>({value,count})).sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value)),topTags=ranked(tagCounts),topRulers=ranked(rulerCounts),evidence=[];
    hitList.forEach(h=>evidence.push({kind:'hit',id:h.id,value:h.name,count:h.count,subjectIds:h.subjectIds||[],raw:h}));perSky.forEach(s=>s.skyEvidence.forEach(x=>evidence.push({...x,raw:x})));patterns.forEach((p,i)=>evidence.push({kind:'pattern',id:p.type+':'+p.value+':'+i,value:p.value,count:p.count||0,subjectIds:p.subjectIds||[],raw:p}));topRulers.forEach(x=>evidence.push({kind:'ruler',id:x.value,value:x.value,count:x.count,raw:x}));topTags.forEach(x=>evidence.push({kind:'tag',id:x.value,value:x.value,count:x.count,raw:x}));
    if(polarity.Active||polarity.Passive)evidence.push({kind:'polarity',id:'active-passive',value:'Active '+polarity.Active+' · Passive '+polarity.Passive,count:polarity.Active+polarity.Passive,raw:polarity});
    const polarityDiagnostic=polaritySign(polarity),signCounts=new Map();patterns.filter(p=>p.type==='sign').forEach(p=>signCounts.set(p.value,(signCounts.get(p.value)||0)+(p.count||0)));if(polarityDiagnostic){polarityDiagnostic.observedCount=signCounts.get(polarityDiagnostic.sign)||0;polarityDiagnostic.observed=polarityDiagnostic.observedCount>0;polarityDiagnostic.signCounts=Object.fromEntries(signCounts)}const analysis={perSky,hits:hitList,patterns,topTags,topRulers,polarity,polarityDiagnostic,evidence};analysis.questions=astrologyQuestionSuggestions(analysis);return analysis;
  }
  function astrologyQuestionCategory(question) {
    const source=String(question?.source||'');
    if(source==='imported')return {id:'imported',label:'Imported questions'};
    if(source==='synthesis')return {id:'synthesis',label:'Synthesis'};
    if(['pattern','cluster','configuration'].includes(source))return {id:'patterns',label:'Patterns & concentrations'};
    if(source==='card-hit')return {id:'card-hits',label:'Card Hits'};
    if(source==='polarity-derived-sign')return {id:'polarity',label:'Polarity'};
    if(source==='planet-relationship')return {id:'planet-relationships',label:'Planet relationships'};
    if(source==='ruler')return {id:'rulers',label:'Repeated rulers'};
    if(source==='tag')return {id:'themes',label:'Repeated themes'};
    return {id:'other',label:'Other suggestions'};
  }
  function astrologyQuestionKey(question) { return question?.importId ? 'imported|'+question.importId : question?.id||String(question?.source||'question')+'|'+String(question?.text||'').trim(); }
  function astrologyQuestionIsSelected(session,question,index) {
    const selection=session?.astrologyQuestionSelection,key=astrologyQuestionKey(question);
    return selection&&Object.prototype.hasOwnProperty.call(selection,key)?!!selection[key]:index<3&&!question.proposition?.experimental;
  }
  function astrologyQuestionGroupsMarkup(entries,session,{compact=false}={}) {
    const groups=[];
    entries.forEach(({question,index})=>{const category=astrologyQuestionCategory(question);let group=groups.find(x=>x.id===category.id);if(!group){group={...category,items:[]};groups.push(group);}group.items.push({question,index});});
    return groups.map(group=>{
      const selectedCount=group.items.filter(({question,index})=>astrologyQuestionIsSelected(session,question,index)).length;
      const categoryChecked=selectedCount===group.items.length&&group.items.length?' checked':'';
      return '<section class="relphi-astrology-question-group" data-astrology-question-group="'+escapeHtml(group.id)+'">'+(compact?'':'<div class="relphi-astrology-question-group-head"><label class="relphi-astrology-category-toggle"><input type="checkbox" data-astrology-category-toggle="'+escapeHtml(group.id)+'"'+categoryChecked+'><strong>'+escapeHtml(group.label)+'</strong></label></div>')+group.items.map(({question,index})=>'<div class="relphi-question-edit-row"><label class="relphi-astrology-question"><input type="checkbox" data-question-select="'+index+'" data-astrology-question="'+index+'" data-astrology-question-category="'+escapeHtml(group.id)+'" '+(astrologyQuestionIsSelected(session,question,index)?'checked':'')+'><span><strong>'+escapeHtml(question.text)+'</strong><small>'+escapeHtml(packLabel(candidateSettings(session,'astro:'+astrologyQuestionKey(question),question.pack).pack))+'</small></span></label></div>').join('')+'</section>';
    }).join('');
  }
  function astrologyEvidenceCategory(item) {
    const kind=String(item?.kind||'');
    if(kind==='hit')return {id:'card-hits',label:'Card Hits'};
    if(kind==='placement')return {id:'placements',label:'Placements'};
    if(kind==='house')return {id:'houses',label:'Houses'};
    if(kind==='aspect')return {id:'aspects',label:'Aspects'};
    if(kind==='configuration')return {id:'configurations',label:'Configurations'};
    if(kind==='planet-relationship')return {id:'planet-relationships',label:'Planet relationships'};
    if(kind==='pattern')return {id:'patterns',label:'Patterns'};
    if(kind==='ruler')return {id:'rulers',label:'Rulers'};
    if(kind==='polarity')return {id:'polarity',label:'Polarity'};
    if(kind==='tag')return {id:'themes',label:'Themes'};
    return {id:'other',label:'Other'};
  }
  function astrologyEvidenceControlsMarkup(analysis,disabled) {
    const groups=[];
    analysis.evidence.forEach(item=>{
      const category=astrologyEvidenceCategory(item);
      let group=groups.find(entry=>entry.id===category.id);
      if(!group){group={...category,items:[]};groups.push(group);}
      group.items.push(item);
    });
    const activeGroups=groups.filter(group=>group.items.some(item=>['hit','placement','house','aspect','configuration','planet-relationship','pattern','ruler','polarity','tag'].includes(String(item.kind||''))));
    const allItems=activeGroups.flatMap(group=>group.items);
    const enabledCount=allItems.filter(item=>!disabled.has(astrologyEvidenceKey(item))).length;
    const masterChecked=allItems.length&&enabledCount===allItems.length?' checked':'';
    return '<section class="relphi-astrology-evidence-controls"><div class="relphi-astrology-evidence-control-head"><strong>Evidence</strong><label class="relphi-astrology-evidence-master"><input type="checkbox" data-astrology-evidence-master'+masterChecked+'> <span>All evidence</span></label></div><div class="relphi-astrology-evidence-categories">'+activeGroups.map(group=>{const count=group.items.filter(item=>!disabled.has(astrologyEvidenceKey(item))).length;const checked=count===group.items.length&&group.items.length?' checked':'';return '<label><input type="checkbox" data-astrology-evidence-category="'+escapeHtml(group.id)+'"'+checked+'><span>'+escapeHtml(group.label)+'</span></label>';}).join('')+'</div></section>';
  }
  function astrologyAnalysisMarkup(analysis,session) {
    if(!analysis)return '';const disabled=new Set(session?.astrologyDisabledEvidence||[]),checked=item=>disabled.has(astrologyEvidenceKey(item))?'':' checked';
    const evidenceBox=(item,label)=>{const category=astrologyEvidenceCategory(item);return '<label class="relphi-astrology-evidence"><input type="checkbox" data-astrology-evidence="'+escapeHtml(astrologyEvidenceKey(item))+'" data-astrology-evidence-category-id="'+escapeHtml(category.id)+'"'+checked(item)+'><span>'+label+'</span></label>';};
    const hits=analysis.hits.map(h=>evidenceBox({kind:'hit',id:h.id},'<strong>'+escapeHtml(h.name)+'</strong> ×'+h.count)).join('');
    const summaries=[...analysis.patterns.map((p,i)=>({kind:'pattern',id:p.type+':'+p.value+':'+i,value:p.value,count:p.count||0,type:p.type})),...analysis.topRulers.map(x=>({...x,kind:'ruler',id:x.value,type:'ruler'})),...(analysis.polarity.Active||analysis.polarity.Passive?[{kind:'polarity',id:'active-passive',value:'Active '+analysis.polarity.Active+' · Passive '+analysis.polarity.Passive,count:analysis.polarity.Active+analysis.polarity.Passive,type:'polarity'}]:[]),...analysis.topTags.slice(0,10).map(x=>({...x,kind:'tag',id:x.value,type:'tag'}))].sort((a,b)=>(b.count||0)-(a.count||0));
    const pd=analysis.polarityDiagnostic,polarityDetail=pd?' <small class="relphi-polarity-bin">'+pd.winner+' '+(pd.share*100).toFixed(1)+'% · excess '+(pd.excess*100).toFixed(1)+' points → <strong>'+pd.sign+'</strong> · bin '+(pd.index+1)+'/6</small>':'';
    const summary=summaries.map(x=>evidenceBox(x,'<strong>'+escapeHtml(x.value)+'</strong> · '+escapeHtml(x.type)+(x.count?' ×'+x.count:'')+(x.kind==='polarity'?polarityDetail:''))).join('');
    const diagnostic=pd?'<div class="relphi-polarity-diagnostic"><strong>Experimental polarity → sign test</strong><span>'+pd.winner+' selects the '+(pd.winner==='Active'?'Yang':'Yin')+' signs; '+(pd.excess*100).toFixed(1)+'-point excess selects bin '+(pd.index+1)+'/6 → <strong>'+pd.sign+'</strong>.</span><span class="relphi-polarity-test-result"><strong>Independent check:</strong> '+(pd.observed?escapeHtml(pd.sign)+' is independently concentrated ×'+pd.observedCount:'no independent '+escapeHtml(pd.sign)+' concentration')+'.</span><small>Experimental derived-sign evidence — included in the question generator while Polarity is checked.</small></div>':'';
    const enabled=new Set(analysis.evidence.map(astrologyEvidenceKey).filter(key=>!disabled.has(key))),questionList=[...astrologyQuestionSuggestions(analysis,enabled),...(session.astrologyImportedQuestions||[])],entries=questionList.map((question,index)=>({question,index}));
    const primary=entries.filter(({question,index})=>index<3||astrologyQuestionIsSelected(session,question,index)||question.source==='imported'),additional=entries.filter(entry=>!primary.includes(entry));
    const questions=astrologyQuestionGroupsMarkup(primary,session,{compact:true}),more=astrologyQuestionGroupsMarkup(additional,session);
    session.astrologyVisibleQuestions=questionList;
    const skyChannels=analysis.perSky.map(s=>{const items=s.skyEvidence.filter(x=>['placement','planet-relationship','house','aspect','configuration'].includes(x.kind)).map(x=>evidenceBox(x,'<strong>'+escapeHtml(x.value)+'</strong>'+(x.detail?' · '+escapeHtml(x.detail):''))).join('');return items?'<section><h4>Sky evidence · '+escapeHtml(s.name)+'</h4><div class="relphi-evidence-list">'+items+'</div></section>':''}).join('');
    const evidenceControls=astrologyEvidenceControlsMarkup(analysis,disabled);
    return '<div class="relphi-astrology-analysis"><section class="relphi-astrology-questions"><div class="relphi-astrology-question-head"><h4>Suggested questions</h4></div>'+
      questionSettingsBar(session.draft,{link:false,import:true,bulk:false})+questions+
      '<div class="relphi-astrology-own-question">'+questionEditBox(questionList.length)+'<label><span>Your question</span><input type="text" data-astrology-own-question value="'+escapeHtml(session?.astrologyOwnQuestion||'')+'" placeholder="Write your own question…"></label></div>'+
      '<details class="relphi-astrology-advanced relphi-astrology-more" data-astrology-more '+(session.astrologyMore?'open':'')+'><summary><strong>More questions</strong><span>'+additional.length+' more</span></summary><div class="relphi-astrology-advanced-body"><label class="relphi-question-select-all"><input type="checkbox" id="relphiSelectAllQuestions" aria-label="Select all questions for editing"> <span>Select all questions</span></label>'+more+'</div></details></section>'+
      '<details class="relphi-astrology-advanced relphi-astrology-evidence-disclosure" data-astrology-evidence-disclosure '+(session.astrologyEvidenceOpen?'open':'')+'><summary><strong>Evidence</strong><span>'+enabled.size+' of '+analysis.evidence.length+'</span></summary><div class="relphi-astrology-advanced-body">'+evidenceControls+'<section><h4>Card Hits</h4><div class="relphi-evidence-list">'+hits+'</div></section>'+skyChannels+'<section><h4>Patterns & concentrations</h4><div class="relphi-evidence-list">'+summary+'</div></section>'+diagnostic+'</div></details></div>';
  }
  function astrologySavedSkies() {
    try {
      const list=JSON.parse(localStorage.getItem('relphiSkyLibraryV1')||'[]');
      return Array.isArray(list) ? list.filter(record=>{
        if(!record)return false;
        const name=String(record.name||record.metadata?.savedSkyName||'').trim();
        const placements=record.placements||record.positions||record.points||record.bodies||{};
        return !!name&&!!placements&&Object.keys(placements).length>0;
      }) : [];
    } catch (_) { return []; }
  }
  function astrologySavedSkyRef(record) {
    return String(record?.id||record?.savedSkyId||record?.metadata?.savedSkyId||record?.name||'');
  }
  function astrologySavedSkyOptions(selectedId) {
    const records=astrologySavedSkies();
    return records.map(record=>{const id=astrologySavedSkyRef(record);return id?'<option value="saved:'+escapeHtml(id)+'" '+(selectedId===id?'selected':'')+'>'+escapeHtml(String(record.name||record.metadata?.savedSkyName||'Saved sky'))+'</option>':'';}).join('');
  }
  function astrologySharedConnectorSky() {
    const live=window.RelphiSkyConnector?.context?.();
    if(live?.enabled&&live?.source==='saved'&&live.savedSkyId){
      const record=live.savedSky||astrologySavedSkies().find(item=>astrologySavedSkyRef(item)===String(live.savedSkyId));
      if(record)return {id:String(live.savedSkyId),name:String(record.name||record.metadata?.savedSkyName||'Connected sky'),record};
    }
    try{
      const connector=JSON.parse(localStorage.getItem('relphiDrawingBoardSkyConnectorV1')||'null');
      if(connector?.enabled&&connector?.source==='saved'&&connector.savedSkyId){
        const record=astrologySavedSkies().find(item=>astrologySavedSkyRef(item)===String(connector.savedSkyId));
        if(record)return {id:String(connector.savedSkyId),name:String(record.name||record.metadata?.savedSkyName||'Connected sky'),record};
      }
    }catch(_){}
    return null;
  }
  function astrologySeedFromSharedConnector(session) {
    if(!session||session.astrologyConnectorSeeded)return;
    session.astrologyConnectorSeeded=true;
    const shared=astrologySharedConnectorSky();
    if(!session.astrologySkyASource){
      session.astrologySkyASource=shared?'saved:'+shared.id:'here-now';
    }
    if(!session.astrologySkyBSource)session.astrologySkyBSource='here-now';
    if(!Number.isFinite(Number(session.astrologySkyCount))||Number(session.astrologySkyCount)<1)session.astrologySkyCount=1;
    if(shared&&session.astrologySkyASource==='saved:'+shared.id){
      session.astrologyInheritedConnectorId=shared.id;
      session.astrologyInheritedConnectorName=shared.name;
    }
  }
  function invalidateAstrologyConnection(session) {
    if(!session)return;
    session.astrologyAnalysis=null;
    session.astrologyResolved=null;
    session.astrologyVisibleQuestions=[];
    session.astrologyQuestionSelection={};
    session.astrologyDisabledEvidence=[];
  }
  function astrologySkySourceMarkup(slot,session,disabled=false) {
    const isB=slot==='B',key=isB?'astrologySkyBSource':'astrologySkyASource';
    const value=session[key]||'here-now';
    const selectedId=value.startsWith('saved:')?value.slice(6):'';
    const records=astrologySavedSkies();
    const inherited=!isB&&session.astrologyInheritedConnectorId&&selectedId===String(session.astrologyInheritedConnectorId);
    const label=isB?'Sky B':Number(session.astrologySkyCount)>1?'Sky A':'Sky';
    return '<div class="relphi-astrology-sky-source" data-astrology-sky-slot="'+slot+'">'+
      '<div class="relphi-astrology-sky-source-head"><strong>'+label+'</strong>'+
        (inherited?'<span class="relphi-astrology-inherited-sky">Connected</span>':'')+
        (isB?'<button type="button" class="relphi-button relphi-button--quiet relphi-remove-astrology-sky" data-remove-astrology-sky="B" '+(disabled?'disabled':'')+'>Remove</button>':'')+
      '</div>'+
      '<select aria-label="'+(isB?'Second sky':'Primary sky')+'" data-astrology-sky-source="'+slot+'" '+(disabled?'disabled':'')+'>'+
        '<option value="here-now" '+(value==='here-now'?'selected':'')+'>Here & Now</option>'+
        (records.length?'<optgroup label="Saved Skies">'+astrologySavedSkyOptions(selectedId)+'</optgroup>':'')+
      '</select>'+
      (records.length?'':'<small class="relphi-saved-sky-empty">No Saved Skies were found in the shared Sky Chart library.</small>')+
    '</div>';
  }
  function astrologyResolveSavedSky(source) {
    if(!String(source||'').startsWith('saved:')) return null;
    const ref=String(source).slice(6);
    return astrologySavedSkies().find(record=>astrologySavedSkyRef(record)===ref)||null;
  }
  function astrologyWhereWhenPacket() {
    try {
      const p=JSON.parse(localStorage.getItem('relphiPlanetaryHoursWhereWhen')||'null')||{};
      return {latitude:p.lat??p.latitude,longitude:p.lon??p.longitude,timeZone:p.tz??p.timeZone,location:p.loc??p.location};
    } catch (_) { return {}; }
  }
  function astrologyCalculateHereNow(houseSystem) {
    const packet=astrologyWhereWhenPacket();
    const bridge=optionsBridge();
    if(!bridge?.calculateReadingSky)throw new Error('Sky calculator failed to load. Reload Drawing Board.');
    return bridge.calculateReadingSky({...packet,date:new Date(),timeZone:packet.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',houseSystem,name:'Here & Now'});
  }
  async function astrologyResolveSource(source,houseSystem) {
    if(String(source||'')==='here-now')return astrologyCalculateHereNow(houseSystem);
    const saved=astrologyResolveSavedSky(source);if(saved)return clone(saved);
    throw new Error('Choose a valid sky source.');
  }
  function astrologyHouseSystemMarkup(session,disabled=false) {
    const value=window.RelphiSkyConnector?.houseSystem?.()||'whole-sign',options=[['whole-sign','Whole Sign'],['equal-house','Equal House'],['porphyry','Porphyry'],['placidus','Placidus'],['alcabitius','Alcabitius'],['regiomontanus','Regiomontanus'],['campanus','Campanus'],['koch','Koch']];
    return '<details class="relphi-astrology-advanced" data-astrology-advanced '+(session.astrologyAdvanced?'open':'')+'>'+
      '<summary><strong>Houses</strong><span>'+escapeHtml(options.find(([v])=>v===value)?.[1]||'Whole Sign')+'</span></summary>'+
      '<div class="relphi-astrology-advanced-body">'+
        
        '<label class="relphi-astrology-house-system"><span>House system</span><select data-astrology-house-system '+(disabled?'disabled':'')+'>'+options.map(([v,n])=>'<option value="'+v+'" '+(value===v?'selected':'')+'>'+n+'</option>').join('')+'</select><small>Shared with Sky Connector.</small></label>'+
      '</div>'+
    '</details>';
  }
  function astrologySurfaceMarkup(session,disabled=false) {
    astrologySeedFromSharedConnector(session);
    const count=Math.max(1,Math.min(2,Number(session.astrologySkyCount)||1));
    return '<section class="relphi-referent-panel relphi-astrology-surface">'+
      ''+
      '<div class="relphi-astrology-sky-sources">'+
        (count>0?astrologySkySourceMarkup('A',session,disabled):'')+
        (count>1?astrologySkySourceMarkup('B',session,disabled):'')+
        (count<2?'<button type="button" class="relphi-add-sky" data-add-astrology-sky '+(disabled?'disabled':'')+'>+ Compare a second sky</button>':'')+
      '</div>'+astrologyHouseSystemMarkup(session,disabled)+
      (count?'<div class="relphi-astrology-bridge-status"><span data-astrology-sky-status>'+(session.astrologyAnalysis?escapeHtml([session.astrologyResolved?.skyA,session.astrologyResolved?.skyB].filter(sky=>sky?.houseError).map(sky=>(sky.name||'Sky')+': '+sky.houseError+' House evidence omitted.').join(' ')||'Sky ready.') :'Choose a sky.')+'</span><button type="button" id="relphiConnectSky" '+(disabled?'disabled':'')+'>'+(session.astrologyAnalysis?'Refresh':count>1?'Use skies':'Use sky')+'</button></div>':'')+
      (session.astrologyAnalysis?astrologyAnalysisMarkup(session.astrologyAnalysis,session):'')+
      '</section>';
  }

  function mixedValue(values) {
    const normalized=values.map(value=>String(value??''));
    return normalized.length && normalized.every(value=>value===normalized[0]) ? normalized[0] : '__mixed__';
  }
  function questionSettingsCogMarkup(){
    return '<button type="button" class="relphi-question-settings-cog relphi-question-icon-button" data-question-settings-cog aria-label="Card options for selected questions" title="Card options for selected questions" aria-expanded="false" aria-controls="relphiQuestionSettingsPanel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg></button>';
  }
  function questionSettingsToolbarMarkup(draft,{link=true}={}) {
    const defaults=bespokeDefaultQuestionSettings(draft);
    return '<div id="relphiQuestionSettingsPanel" class="relphi-question-toolbar-settings" aria-label="Card options for selected questions" hidden>'+
      '<div class="relphi-question-toolbar-pack" title="Sub-pack"><select id="relphiQuestionControllerPack" class="relphi-select" aria-label="Sub-pack">'+packOptions(defaults.pack)+'</select><button type="button" class="relphi-subpack-create" data-create-subpack aria-label="Create a sub-pack"><span aria-hidden="true"></span></button></div>'+
      '<label class="relphi-question-toolbar-cards" title="Cards per question"><input id="relphiQuestionControllerCards" class="relphi-input" type="number" inputmode="numeric" min="1" max="12" step="1" value="'+defaults.cardCount+'" aria-label="Cards per selected question"><span>× Cards</span></label>'+
      (link?'<label class="relphi-question-toolbar-link" title="Share card with"><select id="relphiQuestionControllerLink" class="relphi-select" aria-label="Share card with"><option value="">No link</option></select></label>':'')+
      '<label class="relphi-question-toolbar-check"><input id="relphiQuestionControllerReversals" type="checkbox" '+(defaults.reversals?'checked':'')+'> <span>Reversals</span></label>'+
      '<label class="relphi-question-toolbar-check"><input id="relphiQuestionControllerRepeats" type="checkbox" '+(defaults.repeats?'checked':'')+'> <span>Repeats</span></label>'+
    '</div>';
  }

  function questionImportButtonMarkup(disabled=false){
    return '<button type="button" class="relphi-question-icon-button" data-question-import aria-label="Import questions" title="Import questions" '+(disabled?'disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg></button>';
  }
  function parseQuestionCsv(value){
    const records=[];let row=[],field='',quoted=false;
    const pushField=()=>{row.push(field);field='';};
    const pushRow=()=>{pushField();if(row.some(x=>x.trim()))records.push(row);row=[];};
    for(let i=0;i<value.length;i++){
      const c=value[i];
      if(c==='"'&&quoted&&value[i+1]==='"'){field+='"';i++;}
      else if(c==='"'&&(quoted||!field))quoted=!quoted;
      else if(!quoted&&c===',')pushField();
      else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&value[i+1]==='\n')i++;pushRow();}
      else field+=c;
    }
    if(quoted)throw Error('Unclosed CSV quote.');
    if(field||row.length)pushRow();
    if(!records.length)return [];
    const header=records[0].map(v=>v.trim().toLowerCase()),col=header.findIndex(v=>['question','questions','text'].includes(v));
    if(col<0){if(records.some(r=>r.length!==1))throw Error('Multi-column CSV needs a Question column; quote fields containing commas.');return records.map(r=>({text:r[0]}));}
    return records.slice(1).map(r=>{const get=(...names)=>{const i=header.findIndex(v=>names.includes(v));return i<0?undefined:r[i];};return {text:r[col],pack:get('pack','sub-pack','subpack'),cardCount:get('cards','cardcount'),linkTo:get('linkto'),reversals:get('reversals'),repeats:get('repeats')};});
  }
  function parseImportedQuestions(value,format='text'){
    const input=String(value||'').replace(/^\uFEFF/,'').trim();if(!input)return [];
    let rows;
    if(format==='csv')rows=parseQuestionCsv(input);
    else if(/^\s*\{/.test(input)&&/"relphiQuestions"\s*:/.test(input)){
      rows=JSON.parse(input).relphiQuestions;if(!Array.isArray(rows))throw Error('Invalid Relphi question list.');
    }else if(/^\d+\.\s+.+\r?\n\s+Sub-pack: /m.test(input)){
      rows=input.split(/\r?\n\r?\n(?=\d+\.\s)/).map(block=>{
        const m=block.match(/^\d+\.\s+([\s\S]+?)\r?\n\s+Sub-pack: (.+)\r?\n\s+Cards: (\d+)\r?\n\s+Share card with: (No link|Question \d+)\r?\n\s+Reversals: (On|Off)\r?\n\s+Repeats: (On|Off)\s*$/);
        if(!m)throw Error('Incomplete copied Relphi question list.');
        return {text:m[1],pack:m[2],cardCount:m[3],linkTo:m[4]==='No link'?'':String(Number(m[4].slice(9))-1),reversals:m[5],repeats:m[6]};
      });
    }else rows=input.split(/\r?\n|\r/).map(text=>({text:text.replace(/^\s*(?:\d+[.)]\s+|[-*•]\s+)/,'')}));
    const clean=rows.map(item=>{
      if(typeof item==='string')item={text:item};
      const text=String(item?.text||'').trim();if(!text)return null;
      const settings={};
      if(item.pack!=null&&String(item.pack).trim()){
        const value=String(item.pack).trim(),matches=packItems().filter(([id,label])=>id===value||label===value);
        if(matches.length!==1)throw Error('Unknown or ambiguous sub-pack: '+value);settings.pack=matches[0][0];
      }
      if(item.cardCount!=null&&String(item.cardCount).trim()){const count=Number(item.cardCount);if(!Number.isInteger(count)||count<1||count>12)throw Error('Cards per question must be 1–12.');settings.cardCount=count;}
      for(const key of ['reversals','repeats'])if(item[key]!=null&&String(item[key]).trim()){const v=String(item[key]).toLowerCase();if(!['true','false','on','off','1','0'].includes(v))throw Error('Invalid '+key+' value.');settings[key]=['true','on','1'].includes(v);}
      if(item.linkTo!=null&&String(item.linkTo)!=='')settings.linkTo=String(item.linkTo);
      if(Array.isArray(item.keywordTags))settings.keywordTags=item.keywordTags.map(String);
      if(item.keywordMatchMode==='all'||item.keywordMatchMode==='any')settings.keywordMatchMode=item.keywordMatchMode;
      return {text,settings};
    }).filter(Boolean);
    clean.forEach((row,i)=>{if(row.settings.linkTo==null)return;const link=Number(row.settings.linkTo);if(!Number.isInteger(link)||link<0||link>=clean.length||link===i)throw Error('Invalid linked question in row '+(i+1)+'.');});
    return clean;
  }
  async function readQuestionDocx(file){
    const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
    let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
    if(end<0)throw Error('Invalid DOCX file.');
    let pos=view.getUint32(end+16,true);const count=view.getUint16(end+10,true),decoder=new TextDecoder();
    for(let i=0;i<count;i++){
      if(pos+46>bytes.length||view.getUint32(pos,true)!==0x02014b50)throw Error('Invalid DOCX directory.');
      const method=view.getUint16(pos+10,true),size=view.getUint32(pos+20,true),expanded=view.getUint32(pos+24,true),nameLen=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true),local=view.getUint32(pos+42,true);
      const name=decoder.decode(bytes.slice(pos+46,pos+46+nameLen));pos+=46+nameLen+extra+comment;if(name!=='word/document.xml')continue;
      if(expanded>8*1024*1024||local+30>bytes.length||view.getUint32(local,true)!==0x04034b50)throw Error('DOCX document is too large or invalid.');
      const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);if(start+size>bytes.length)throw Error('Invalid DOCX document data.');
      let data=bytes.slice(start,start+size);
      if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else if(method!==0)throw Error('Unsupported DOCX compression.');
      const xml=new DOMParser().parseFromString(decoder.decode(data),'application/xml');if(xml.querySelector('parsererror'))throw Error('Invalid DOCX document text.');
      const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      return Array.from(xml.getElementsByTagNameNS(ns,'p')).map(p=>Array.from(p.getElementsByTagNameNS(ns,'t')).map(t=>t.textContent).join('')).join('\n');
    }
    throw Error('No document text found in DOCX.');
  }
  function openQuestionImport(host,{capacity,onImport,allowLinks=true}){
    if(!host.isConnected)return;
    const dialog=document.createElement('dialog');dialog.className='relphi-question-import-dialog';dialog.setAttribute('aria-label','Import questions');
    dialog.innerHTML='<header class="relphi-question-import-header"><span class="relphi-question-import-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg></span><div><span class="relphi-question-import-eyebrow">Question Builder</span><h3>Import questions</h3><p>Add to your reading without replacing existing questions.</p></div></header>'+
      '<div class="relphi-question-import-body">'+
      '<label class="relphi-question-import-file"><input type="file" accept=".txt,.csv,.docx" data-import-file><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-7m-3 3 3-3 3 3"/></svg><span class="relphi-question-import-file-copy"><strong data-import-filename>Choose a file</strong><small>or drop it here · TXT, CSV, DOCX</small></span><span class="relphi-question-import-browse" aria-hidden="true">Browse</span></label>'+
      '<div class="relphi-question-import-separator"><span>or paste</span></div>'+
      '<label class="relphi-question-import-paste"><span>Questions <small>One per line</small></span><textarea rows="5" data-import-text placeholder="What should I recognize?&#10;What should I cultivate?&#10;What should I release?"></textarea></label>'+
      '<div class="relphi-question-import-review"><div data-import-status role="status" aria-live="polite"></div><ol data-import-preview class="relphi-question-import-preview"></ol></div></div>'+
      '<footer class="relphi-question-import-actions"><button type="button" data-import-cancel>Cancel</button><button type="button" data-import-confirm class="primary" disabled>Import questions</button></footer>';
    document.body.append(dialog);
    const area=dialog.querySelector('[data-import-text]'),status=dialog.querySelector('[data-import-status]'),preview=dialog.querySelector('[data-import-preview]'),confirm=dialog.querySelector('[data-import-confirm]');
    const filename=dialog.querySelector('[data-import-filename]');
    let format='text',parsed=[],generation=0;
    const review=()=>{
      parsed=[];preview.replaceChildren();confirm.disabled=true;status.classList.remove('is-error');
      try{
        parsed=parseImportedQuestions(area.value,format);
        if(parsed.length>capacity())throw Error('Only '+capacity()+' additional questions fit. Shorten the list.');
        if(!allowLinks&&parsed.some(row=>row.settings.linkTo!=null))throw Error('Shared-card links are supported in Bespoke and See What Surfaces. Import this linked list there.');
        for(const row of parsed){const li=document.createElement('li');li.textContent=row.text;const details=Object.entries(row.settings).map(([k,v])=>k+': '+v).join(' · ');if(details){const small=document.createElement('small');small.textContent=details;li.append(small);}preview.append(li);}
        status.textContent=parsed.length?parsed.length+' question'+(parsed.length===1?'':'s')+' ready to append.':'Paste or choose a file to preview questions.';confirm.disabled=!parsed.length;
      }catch(e){status.textContent=e.message;status.classList.add('is-error');parsed=[];}
    };
    area.addEventListener('input',()=>{generation++;review();});
    const load=async file=>{
      if(!file)return;const token=++generation;confirm.disabled=true;status.classList.remove('is-error');status.textContent='Reading file…';filename.textContent=file.name;
      try{
        if(file.size>5*1024*1024)throw Error('Choose a file smaller than 5 MB.');
        const ext=file.name.split('.').pop().toLowerCase();if(!['txt','csv','docx'].includes(ext))throw Error('Choose a TXT, CSV or DOCX file.');
        const content=ext==='docx'?await readQuestionDocx(file):await file.text();if(token!==generation||!dialog.isConnected)return;
        area.value=content;format=ext==='csv'?'csv':'text';review();
      }catch(e){if(token===generation){status.textContent=e.message;status.classList.add('is-error');parsed=[];preview.replaceChildren();confirm.disabled=true;}}
    };
    dialog.querySelector('[data-import-file]').addEventListener('change',e=>load(e.target.files[0]));
    const drop=dialog.querySelector('.relphi-question-import-file');drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('is-dragging');});drop.addEventListener('dragleave',e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('is-dragging');});drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('is-dragging');load(e.dataTransfer.files[0]);});
    dialog.querySelector('[data-import-cancel]').addEventListener('click',()=>dialog.close());
    confirm.addEventListener('click',()=>{if(!host.isConnected){dialog.close();return;}if(!parsed.length||parsed.length>capacity())return;onImport(parsed);dialog.close();});
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});review();dialog.showModal();
  }
  function importedQuestionSettings(row,defaults,offset){
    const settings={...defaults,...row.settings};if(row.settings.linkTo!=null)settings.linkTo=String(offset+Number(row.settings.linkTo));return settings;
  }

  function questionSettingsBar(draft,options={}) {
    return '<div class="relphi-question-toolbar">'+(options.bulk===false?'':'<label class="relphi-question-select-all"><input type="checkbox" id="relphiSelectAllQuestions" aria-label="Select all questions for editing"> <span>Select all</span></label>')+'<div class="relphi-question-toolbar-actions">'+questionSettingsCogMarkup()+(options.import?questionImportButtonMarkup(options.disabled):'')+'</div></div>'+questionSettingsToolbarMarkup(draft,options);
  }
  function questionEditBox(index,checked=false) {
    return '<label class="relphi-question-settings-select"><input type="checkbox" data-question-select="'+index+'" aria-label="Edit settings for question '+(index+1)+'" '+(checked?'checked':'')+'> Edit</label>';
  }
  function bindQuestionSettingsToolbar(host,{labels,defaults,read,write,onSelection=()=>{},onChange=()=>{},importOptions=null}) {
    const selected=()=>Array.from(host.querySelectorAll('[data-question-select]:checked')).map(box=>Number(box.dataset.questionSelect)).filter(i=>Number.isInteger(i)&&i>=0&&i<labels().length).sort((a,b)=>a-b);
    const c={pack:host.querySelector('#relphiQuestionControllerPack'),cards:host.querySelector('#relphiQuestionControllerCards'),link:host.querySelector('#relphiQuestionControllerLink'),reversals:host.querySelector('#relphiQuestionControllerReversals'),repeats:host.querySelector('#relphiQuestionControllerRepeats'),createPack:host.querySelector('[data-create-subpack]')};
    const all=host.querySelector('#relphiSelectAllQuestions');
    const cog=host.querySelector('[data-question-settings-cog]');
    const optionsPanel=host.querySelector('#relphiQuestionSettingsPanel');
    // Disclosure state belongs to the current builder session, not to individual
    // questions. Keep it across rerenders without persisting it across readings.
    const disclosure=host.closest('.relphi-surface-question-composer')||optionsSession;
    const isOpen=()=>disclosure?.questionSettingsOpen===true;
    const setOpen=open=>{
      if(disclosure)disclosure.questionSettingsOpen=open;
      if(optionsPanel)optionsPanel.hidden=!open;
      cog?.setAttribute('aria-expanded',String(open));
    };
    setOpen(isOpen());
    if(importOptions)host.querySelector('[data-question-import]')?.addEventListener('click',()=>openQuestionImport(host,importOptions));
    cog?.addEventListener('click',()=>setOpen(optionsPanel?.hidden===true));
    const sync=()=>{
      const indexes=selected(),any=indexes.length>0,allSelected=any&&indexes.length===labels().length;
      if(all){all.checked=allSelected;all.indeterminate=any&&!allSelected;}
      Object.values(c).forEach(node=>{if(node)node.disabled=!any;});
      const values=any?indexes.map(read):[defaults()];
      const pack=mixedValue(values.map(item=>item.pack)),cards=mixedValue(values.map(item=>item.cardCount)),links=mixedValue(values.map(item=>item.linkTo??''));
      if(c.pack){c.pack.innerHTML=(pack==='__mixed__'?'<option value="__mixed__">Mixed — choose to change</option>':pack===''?'<option value="">Choose sub-pack…</option>':'')+packOptions(pack==='__mixed__'?'':pack);c.pack.value=pack;}
      if(c.cards)c.cards.value=cards==='__mixed__'?'':cards;
      if(c.link){c.link.innerHTML=(links==='__mixed__'?'<option value="__mixed__">Mixed — choose to change</option>':'')+'<option value="">No link</option>'+labels().map((label,i)=>indexes.includes(i)?'':'<option value="'+i+'">Question '+(i+1)+'</option>').join('');c.link.value=links;}
      for(const key of ['reversals','repeats'])if(c[key]){const states=values.map(item=>key==='reversals'?item[key]!==false:!!item[key]);c[key].checked=states.every(Boolean);c[key].indeterminate=states.some(Boolean)&&!states.every(Boolean);}
      onSelection(indexes);
    };
    const apply=patch=>{const indexes=selected();if(!indexes.length)return false;indexes.forEach(i=>write(i,patch));sync();onChange(patch,indexes);return true;};
    all?.addEventListener('change',()=>{host.querySelectorAll('[data-question-select]').forEach(box=>{box.checked=all.checked;});sync();});
    host.addEventListener('change',event=>{if(event.target.matches('[data-question-select]'))sync();});
    c.pack?.addEventListener('change',()=>{if(c.pack.value&&c.pack.value!=='__mixed__')apply({pack:c.pack.value});});
    c.cards?.addEventListener('change',()=>{if(c.cards.value!=='')apply({cardCount:Math.max(1,Math.min(12,Math.trunc(Number(c.cards.value)||1)))});});
    c.link?.addEventListener('change',()=>{if(c.link.value!=='__mixed__')apply({linkTo:c.link.value});});
    for(const key of ['reversals','repeats'])c[key]?.addEventListener('change',()=>apply({[key]:c[key].checked}));
    c.createPack?.addEventListener('click',()=>window.RelphiCustomSubpacks?.open?.({onSave:pack=>{if(host.isConnected)apply({pack:'custom:'+pack.id});}}));
    sync();return {selected,sync,apply};
  }
  function candidateSettings(session,key,pack) {
    return {pack:String(pack??'full'),cardCount:1,linkTo:'',reversals:session.draft.reversals!==false,repeats:!!session.draft.repeats,...session.candidateSettings?.[key]};
  }
  function writeCandidateSettings(session,key,pack,patch) {
    session.candidateSettings ||= {};
    session.candidateSettings[key]={...candidateSettings(session,key,pack),...patch};
  }

  function bespokeMarkup(draft,hasCards) {
    const clonedFrom=!draft.templateId&&draft.basedOnTemplateId?templateById(draft.basedOnTemplateId):null;
    return '<section class="relphi-referent-panel">'+
      (clonedFrom?'<div class="relphi-template-clone-note"><strong>Editing a copy of '+escapeHtml(clonedFrom.name)+'</strong><span>The original template stays untouched. Name and save this Bespoke version if you want to keep it; you can also continue without saving.</span></div>':'')+
      '<div class="relphi-question-toolbar"><label class="relphi-question-select-all"><input type="checkbox" id="relphiSelectAllQuestions" aria-label="Select all questions for editing"> <span>Select all</span></label><div class="relphi-question-toolbar-actions">'+questionSettingsCogMarkup()+questionImportButtonMarkup(hasCards)+'<button type="button" id="relphiCopyBespokeQuestions" class="relphi-button relphi-question-copy" aria-label="Copy all Bespoke questions and advanced settings"></button><button type="button" id="relphiMoveQuestionsUp" class="relphi-question-icon-button" aria-label="Move selected questions up"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 18V6M7 11l5-5 5 5"></path></svg></button><button type="button" id="relphiMoveQuestionsDown" class="relphi-question-icon-button" aria-label="Move selected questions down"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6v12M7 13l5 5 5-5"></path></svg></button><button type="button" id="relphiDeleteQuestions" class="relphi-question-icon-button" aria-label="Delete selected questions"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17"></path></svg></button><button type="button" id="relphiAddPosition" class="relphi-question-icon-button" aria-label="Add question" '+(hasCards||draft.labels.length>=MAX_POSITIONS?'disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6v12M6 12h12"></path></svg></button></div></div>'+
      questionSettingsToolbarMarkup(draft)+
      '<div id="relphiPositionLabels">'+labelsMarkup(draft.labels,draft)+'</div>'+
      '<div class="relphi-bespoke-appearance-host"></div>'+
      '<div class="relphi-template-save"><input id="relphiTemplateName" class="'+((draft.templateName||'Unnamed Template')==='Unnamed Template'?'is-unnamed':'')+'" type="text" maxlength="60" aria-label="Template name" value="'+escapeHtml(draft.templateName||'Unnamed Template')+'" '+(hasCards?'disabled':'')+'><button type="button" id="relphiSaveTemplate" '+(hasCards?'disabled':'')+'>Save template</button></div>'+
      '</section>';
  }
  function hydrateTemplateDraft(draft,template) {
    if(!draft||!template||!Array.isArray(template.positions))return false;
    const ordered=template.positions.slice().sort((a,b)=>(Number(a.drawOrder)||0)-(Number(b.drawOrder)||0));
    draft.templateId=template.id;
    draft.basedOnTemplateId=template.id;
    draft.templateName=template.name||'';
    draft.labels=ordered.map((item,index)=>String(item.label||('Position '+(index+1))));
    draft.positionPacks=ordered.map(item=>String(item.drawScope||template.rules?.drawScope||''));
    draft.positionSettings=[];
    draft.pack=String(template.rules?.drawScope||draft.pack||'full');
    draft.reversals=template.rules?.allowReversals!==false;
    draft.repeats=!!template.rules?.allowRepeats;
    return true;
  }

  // Fit the actual referent inside the card, including long custom questions.
  // The same vector artwork serves the thumbnail and expanded preview.
  function templateReferentArt(label,cw,ch,covering,measure){
    const text=String(label||'').trim();
    const available=cw*.70,slot=ch*(covering ? .20 : .78),center=covering ? -ch*.34 : 0;
    function wrap(size){
      const lines=[];let line='';
      for(const word of text.split(/\s+/)){
        const candidate=line?line+' '+word:word;
        if(measure(candidate)*size<=available){line=candidate;continue;}
        if(line){lines.push(line);line='';}
        if(measure(word)*size<=available){line=word;continue;}
        for(const letter of Array.from(word)){
          if(line&&measure(line+letter)*size>available){lines.push(line);line='';}
          line+=letter;
        }
      }
      if(line)lines.push(line);
      return lines;
    }
    const longest=Math.max(1,...text.split(/\s+/).map(measure));
    let size=covering?Math.min(cw*.12,available/Math.max(1,measure(text))):Math.min(cw*.19,Math.max(cw*.10,available/longest)),lines=covering?[text]:wrap(size);
    for(let attempt=0;attempt<100&&lines.length*size*1.18>slot;attempt++){
      size*=.90;lines=covering?[text]:wrap(size);
    }
    const first=center-(lines.length-1)*size*1.18/2;
    return '<text class="relphi-template-referent" text-rendering="geometricPrecision" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-weight="700" font-size="'+size+'" fill="#601820">'+lines.map((line,i)=>'<tspan x="0" y="'+(first+i*size*1.18)+'" textLength="'+Math.min(available,measure(line)*size)+'" lengthAdjust="spacingAndGlyphs">'+escapeHtml(line)+'</tspan>').join('')+'</text>';
  }
  function templateCardArt(positions, width=300, height=150) {
    const cards=positions.map(p=>{
      const t=p.canonicalTransform||p.transform||{},s=Number(t.scale)||.66;
      const x=Number(t.x||0)*CANVAS_W,y=Number(t.y||0)*CANVAS_H,cw=CARD_W*s,ch=CARD_H*s,angle=Number(t.rotation)||0;
      const rad=angle*Math.PI/180,hw=(Math.abs(Math.cos(rad))*cw+Math.abs(Math.sin(rad))*ch)/2,hh=(Math.abs(Math.sin(rad))*cw+Math.abs(Math.cos(rad))*ch)/2;
      return {x:x+cw/2,y:y+ch/2,cw,ch,angle,hw,hh,z:Number(t.zIndex)||0,label:String(p.label||'').trim()||('Position '+p.drawOrder),covering:positions.some(other=>other.crosses===p.id)};
    }).sort((a,b)=>a.z-b.z);
    if(!cards.length)return '';
    // Fit the actual visible, rotated card artwork, not the larger logical
    // envelopes. Preserve canonical centers, spacing, rotation and z-order.
    const artScale=.78;
    const left=Math.min(...cards.map(c=>c.x-c.hw*artScale)),right=Math.max(...cards.map(c=>c.x+c.hw*artScale)),top=Math.min(...cards.map(c=>c.y-c.hh*artScale)),bottom=Math.max(...cards.map(c=>c.y+c.hh*artScale));
    const gutter=Math.min(6,Math.max(2,Math.min(width,height)*.045));
    const fit=Math.min((width-2*gutter)/Math.max(1,right-left),(height-2*gutter)/Math.max(1,bottom-top));
    // Measure in the same typeface as SVG at a stable reference size.
    const context=document.createElement('canvas').getContext('2d');
    if(context)context.font='700 100px system-ui, sans-serif';
    const measure=value=>context?context.measureText(value).width/100:Array.from(value).length*.8;
    const markup=cards.map(c=>{const x=width/2+(c.x-(left+right)/2)*fit,y=height/2+(c.y-(top+bottom)/2)*fit,cw=c.cw*fit*artScale,ch=c.ch*fit*artScale;
      return '<g data-template-referent="'+escapeHtml(c.label)+'" transform="translate('+x+' '+y+') rotate('+c.angle+')"><title>'+escapeHtml(c.label)+'</title><rect x="'+(-cw/2)+'" y="'+(-ch/2)+'" width="'+cw+'" height="'+ch+'" rx="'+Math.min(2,cw*.06)+'" fill="#fff8e9" stroke="#d6ba88" stroke-width="'+Math.min(.65,cw*.035)+'"/>'+templateReferentArt(c.label,cw,ch,c.covering,measure)+'</g>';
    }).join('');
    return markup;
  }
  function templateArt(template,detail=false){
    const positions=template.positions||[];
    // Keep dense single rows compact vertically in the expanded, readable artwork.
    const singleRow=detail&&positions.length>5&&!template.methodOperations&&positions.every(p=>{
      const t=p.canonicalTransform||p.transform||{},first=positions[0].canonicalTransform||positions[0].transform||{};
      return Number(t.y)===Number(first.y)&&!Number(t.rotation);
    });
    const height=singleRow?70:150;
    let art='';
    const renderCards=(items,w,h)=>templateCardArt(items,w,h);
    if(template.id===RECURSION_ID||template.id===LEGACY_RECURSION_ID){
      const levels=Array.from({length:Math.max(...positions.map(p=>p.recursionLevel))},(_,i)=>i+1);
      const columns=levels.length===4?2:4,w=columns===2?140:68,h=63,pitch=w+5;
      art=levels.map((level,i)=>{const x=8+(i%columns)*pitch,y=7+Math.floor(i/columns)*68;return '<g transform="translate('+x+' '+y+')" data-recursion-preview-level="'+level+'"><rect width="'+w+'" height="'+h+'" rx="5" fill="#601820" stroke="#bd8f69" stroke-width=".6"/>'+renderCards(positions.filter(p=>p.recursionLevel===level),w,51)+'<text x="'+(w/2)+'" y="59" fill="#f5e6ce" text-anchor="middle" font-size="8">Level '+level+'</text></g>';}).join('');
    }else if(template.methodOperations){
      art=template.methodOperations.map((op,i)=>'<g transform="translate('+(12+i*57)+' 41)"><rect width="48" height="64" rx="4" fill="#601820" stroke="#d6ba88"/><text x="24" y="28" text-anchor="middle" fill="#f2dfb8" font-size="13">'+op.number+'</text><text x="24" y="45" text-anchor="middle" fill="#f2dfb8" font-size="7">'+[4,12,12,36,10][i]+' piles</text></g>').join('');
    }else art=renderCards(positions,300,height);
    const svg='<svg class="relphi-template-art" viewBox="0 0 300 '+height+'" role="img" aria-label="'+escapeHtml(template.name)+' layout"'+(detail?' style="--relphi-template-art-ratio:300 / '+height+'"':'')+'><rect width="300" height="'+height+'" fill="#7d1f28"/><rect x="4" y="4" width="292" height="'+(height-8)+'" rx="6" fill="none" stroke="#b88867" stroke-opacity=".4"/>'+art+'</svg>';
    return detail?'<div class="relphi-template-art-scroll" tabindex="0" role="region" aria-label="Expanded template layout">'+svg+'</div>':svg;
  }
  function templatesMarkup(draft,hasCards) {
    const entries=allTemplates();
    const requestedId=draft.templateId||draft.basedOnTemplateId;
    const selected=entries.find(item=>item.id===requestedId)||entries[0];
    if(selected&&draft.templateId!==selected.id)hydrateTemplateDraft(draft,selected);
    const positions=selected?.positions?.slice().sort((a,b)=>a.drawOrder-b.drawOrder)||[];
    const countLabel=item=>item.methodOperations?item.methodOperations.length+' operations':item.cardCount+' cards';
    const tiles=entries.map(item=>'<button type="button" class="relphi-template-tile" data-template-id="'+escapeHtml(item.id)+'" aria-pressed="'+String(selected?.id===item.id)+'" '+(hasCards?'disabled':'')+'>'+templateArt(item)+'<strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(countLabel(item))+'</small></button>').join('');
    const list=selected?.methodOperations?'<ol class="relphi-template-preview">'+selected.methodOperations.map(op=>'<li><strong>'+escapeHtml(op.name)+'</strong> · '+escapeHtml(op.structure)+'</li>').join('')+'</ol>':'<ol class="relphi-template-preview">'+positions.map(item=>'<li>'+escapeHtml(item.label)+'</li>').join('')+'</ol>';
    const note=[POLARITIES_ID,HOUSE_AXES_ID].includes(selected?.id)?'<p class="relphi-template-detail-note">Six opposite axes · two cards per round · turn over the cards on the felt.</p>':selected?.id===RECURSION_ID?'<p class="relphi-template-detail-note relphi-recursion-template-note">Four recursive levels · '+RECURSION_CARD_COUNT+' cards. Mem, Aleph and Shin occupy the three black circles. Earth opens the next level and receives card '+RECURSION_CARD_COUNT+' on Level '+RECURSION_LEVELS+'.</p>':'';
    return '<section class="relphi-referent-panel"><div class="relphi-template-picker"><div class="relphi-template-grid" role="group" aria-label="Choose template">'+tiles+'</div>'+
      (selected?'<section class="relphi-template-detail"><header><h3>'+escapeHtml(selected.name)+'</h3><small>'+escapeHtml(countLabel(selected))+'</small></header>'+templateArt(selected,true)+note+list+'<div class="relphi-template-modify"><button type="button" id="relphiModifyTemplate" '+(hasCards?'disabled':'')+'>Modify a copy</button><span>The original remains unchanged.</span></div></section>':'')+'</div></section>';
  }
  function sacredCardSourceMarkup(session,disabled=false) {
    const source=session?.sacredCardSource==='physical'?'physical':'digital';
    return '<fieldset class="relphi-sacred-card-source"><legend>Drawing method</legend>'+
      '<label class="relphi-sacred-card-source-choice"><input type="radio" name="relphiSacredCardSource" value="digital" data-sacred-card-source '+(source==='digital'?'checked ':'')+(disabled?'disabled ':'')+'><span><strong>Digital</strong><small>Relphi draws the card from the assigned sub-pack.</small></span></label>'+
      '<label class="relphi-sacred-card-source-choice"><input type="radio" name="relphiSacredCardSource" value="physical" data-sacred-card-source '+(source==='physical'?'checked ':'')+(disabled?'disabled ':'')+'><span><strong>Manual</strong><small>Draw from your physical deck, then enter the card and orientation.</small></span></label>'+
    '</fieldset>';
  }

  function appendToOuterPathPanel(markup,addition) {
    const close=markup.lastIndexOf('</section>');
    return close<0 ? markup+addition : markup.slice(0,close)+addition+markup.slice(close);
  }

  function pathPanelMarkup(session,hasCards) {
    const draft=session.draft;
    if (!session.path) return '<p class="relphi-referent-intro">Choose a referent path. Drawing itself stays in the Board tab.</p>';
    const source=sacredCardSourceMarkup(session,hasCards);
    if (session.path==='bespoke') return appendToOuterPathPanel(bespokeMarkup(draft,hasCards),source);
    if (session.path==='templates') return appendToOuterPathPanel(templatesMarkup(draft,hasCards),source);
    if (session.path==='blocks') return '<section class="relphi-referent-panel">'+buildingControlsMarkup(session,hasCards)+suggestionMarkup(session,hasCards)+source+'</section>';
    if (session.path==='surface') return '<section class="relphi-referent-panel">'+surfaceChoicesMarkup(session,hasCards)+source+'</section>';
    if (session.path==='astro') return appendToOuterPathPanel(astrologySurfaceMarkup(session,hasCards),source);
    return '';
  }

  function keepAstrologyConnectorInView(root=panel()) {
    const drawer=root?.querySelector('.relphi-reading-options-drawer');
    const body=drawer?.querySelector('.relphi-options-body');
    const bridge=drawer?.querySelector('.relphi-astrology-bridge-status');
    const button=drawer?.querySelector('#relphiConnectSky');
    if(!drawer||!body||!bridge||!button)return false;
    const bodyRect=body.getBoundingClientRect();
    const bridgeRect=bridge.getBoundingClientRect();
    const pad=14;
    const fullyVisible=bridgeRect.top>=bodyRect.top+pad && bridgeRect.bottom<=bodyRect.bottom-pad;
    if(fullyVisible)return true;
    const targetTop=body.scrollTop+(bridgeRect.top-bodyRect.top)-Math.max(pad,(bodyRect.height-bridgeRect.height)/2);
    // This runs during the same DOM update as the rerender. Never animate it:
    // delayed/smooth correction lets the new drawer visibly flash at scrollTop 0.
    body.scrollTop=Math.max(0,targetTop);
    return true;
  }

  function renderOptions(root = panel(), {preserveScroll=true} = {}) {
    if (!root || !optionsSession) return;
    const previousDrawer=root.querySelector('.relphi-reading-options-drawer');
    const previousBody=previousDrawer?.querySelector('.relphi-options-body');
    const previousScrollTop=preserveScroll&&previousBody ? previousBody.scrollTop : null;
    previousDrawer?.remove();
    const settingsBody=root.querySelector('.relphi-board-settings-body');
    if(!settingsBody)return;
    const session=optionsSession;
    const draft = session.draft;
    const hasCards = currentCardCount(root) > 0;
    const drawer = document.createElement('section');
    drawer.className='relphi-reading-options-drawer is-reading-options-open relphi-referents-drawer';
    drawer.id='drawingBoardReadingOptions';
    drawer.setAttribute('role','region');
    drawer.setAttribute('aria-label','Crafted reading paths');
    draft.stickers=true;
    if(!['digital','physical'].includes(session.sacredCardSource))session.sacredCardSource='digital';
    const activePathPanel=pathPanelMarkup(session,hasCards);
    drawer.innerHTML = '<div class="relphi-options-heading"><div><span class="eyebrow">Drawing Board</span><h3>Crafted Draw</h3></div></div>'+
      (hasCards ? '<p class="relphi-options-note relphi-options-note-visible">Reset Board before changing referents. The reading structure is locked once cards are drawn.</p>' : '')+
      '<div class="relphi-options-body">'+
        '<div class="relphi-referent-path-drawer" id="relphiReferentPanel-'+session.path+'" data-referent-path-panel="'+session.path+'">'+activePathPanel+'</div>'+
        (session.path==='surface'&&!session.pathCollapsed
          ? (()=>{const count=selectedSurfaceKinds(session).length,ready=count>0;return '<aside class="relphi-surface-readiness '+(ready?'is-ready':'')+'" data-surface-readiness role="status" aria-live="polite">'+
              '<div class="relphi-surface-readiness-rail" aria-label="Crafted reading progress">'+
                '<div class="relphi-surface-readiness-step is-complete" data-readiness-step="path"><i aria-hidden="true"></i><strong>Path</strong><small>See What Surfaces</small></div>'+
                '<div class="relphi-surface-readiness-step '+(ready?'is-complete':'')+'" data-readiness-step="questions"><i aria-hidden="true"></i><strong>Questions</strong><small data-surface-question-status>'+(ready?count+' selected':'Choose 1+')+'</small></div>'+
                '<div class="relphi-surface-readiness-step '+(ready?'is-complete is-success':'')+'" data-readiness-step="ready"><i aria-hidden="true"></i><strong>Ready</strong><small data-surface-ready-status>'+(ready?'Minimum met':'Waiting')+'</small></div>'+
              '</div>'+
              '<div class="relphi-surface-readiness-message">'+
                '<span><strong data-surface-readiness-title>'+(ready?'✓ Ready to begin':'↑ Choose at least one question above')+'</strong><small data-surface-readiness-detail>'+(ready?(count+' question'+(count===1?'':'s')+' selected · minimum met'):'One question is enough to craft the reading.')+'</small></span>'+
                '<button type="button" data-surface-select-all-bottom '+(ready?'hidden':'')+'>Select all '+SURFACE_DRAW_KEYS.length+'</button>'+
              '</div>'+
            '</aside>';})()
          : '')+
      '</div>'+
      '<div class="relphi-options-commitbar"><button type="button" id="relphiCancelOptions">Cancel</button><span></span><button type="button" id="relphiApplyOptions" class="primary" '+(session.path==='surface'&&!selectedSurfaceKinds(session).length?'disabled':'')+'>Confirm</button></div>';
    settingsBody.appendChild(drawer);
    if(session.path==='blocks')hydrateBoardGlyphs(drawer);
    renderBoardConfiguration(root);
    const nextBody=drawer.querySelector('.relphi-options-body');
    if(nextBody&&Number.isFinite(previousScrollTop))nextBody.scrollTop=previousScrollTop;
    if(nextBody&&!Number.isFinite(previousScrollTop)){
      const activePath=drawer.querySelector('[data-referent-path].is-active');
      if(activePath){
        const bodyRect=nextBody.getBoundingClientRect(), pathRect=activePath.getBoundingClientRect();
        nextBody.scrollTop=Math.max(0,nextBody.scrollTop+(pathRect.top-bodyRect.top)-8);
      }
    }
    setBoardMode(root,'referents');
    // Resolve the final Astrological viewport before this DOM update paints.
    // Path changes may choose a new landing position; in-path rerenders preserve it.
    if(session.path==='astro' && !session.astrologyAnalysis)keepAstrologyConnectorInView(root);

    drawer.querySelector('[data-add-astrology-sky]')?.addEventListener('click',()=>{
      session.astrologySkyCount=2;
      session.astrologySkyBSource ||= 'here-now';
      invalidateAstrologyConnection(session);
      renderOptions(root,{preserveScroll:true});
    });
    drawer.querySelector('[data-remove-astrology-sky]')?.addEventListener('click',()=>{
      session.astrologySkyCount=1;
      session.astrologySkyBSource='here-now';
      invalidateAstrologyConnection(session);
      renderOptions(root,{preserveScroll:true});
    });
    const setAstrologyEvidenceEnabled=(keys,enabled)=>{
      const disabled=new Set(session.astrologyDisabledEvidence||[]);
      keys.forEach(key=>{if(enabled)disabled.delete(key);else disabled.add(key);});
      session.astrologyDisabledEvidence=[...disabled];
    };
    drawer.querySelectorAll('[data-astrology-evidence]').forEach(box=>box.addEventListener('change',()=>{setAstrologyEvidenceEnabled([box.dataset.astrologyEvidence],box.checked);renderOptions(root);}));
    drawer.querySelectorAll('[data-astrology-evidence-category]').forEach(toggle=>toggle.addEventListener('change',()=>{
      const category=toggle.dataset.astrologyEvidenceCategory;
      const keys=(session.astrologyAnalysis?.evidence||[]).filter(item=>astrologyEvidenceCategory(item).id===category).map(astrologyEvidenceKey);
      setAstrologyEvidenceEnabled(keys,toggle.checked);
      renderOptions(root);
    }));
    drawer.querySelector('[data-astrology-evidence-master]')?.addEventListener('change',event=>{
      const keys=(session.astrologyAnalysis?.evidence||[]).filter(item=>['hit','placement','house','aspect','configuration','planet-relationship','pattern','ruler','polarity','tag'].includes(String(item.kind||''))).map(astrologyEvidenceKey);
      setAstrologyEvidenceEnabled(keys,event.target.checked);
      renderOptions(root);
    });
    drawer.querySelector('[data-astrology-own-question]')?.addEventListener('input',event=>{session.astrologyOwnQuestion=event.target.value;});
    if(session.path==='astro'&&session.astrologyAnalysis){const questionAt=i=>session.astrologyVisibleQuestions?.[i];const key=i=>questionAt(i)?'astro:'+astrologyQuestionKey(questionAt(i)):'astro:own';const pack=i=>questionAt(i)?.pack??'';bindQuestionSettingsToolbar(drawer,{labels:()=>[...(session.astrologyVisibleQuestions||[]).map(q=>q.text),session.astrologyOwnQuestion||'Your question'],defaults:()=>bespokeDefaultQuestionSettings(draft),read:i=>candidateSettings(session,key(i),pack(i)),write:(i,patch)=>writeCandidateSettings(session,key(i),pack(i),patch),importOptions:{allowLinks:false,capacity:()=>Math.max(0,MAX_POSITIONS-(session.astrologyVisibleQuestions||[]).length-(session.astrologyOwnQuestion?.trim()?1:0)),onImport:items=>{
      session.astrologyImportedQuestions ||= [];session.astrologyQuestionSelection ||= {};
      items.forEach(item=>{const settings=importedQuestionSettings(item,bespokeDefaultQuestionSettings(draft),0),q={text:item.text,pack:settings.pack,source:'imported',importId:String(session.astrologyImportedQuestions.length)};session.astrologyImportedQuestions.push(q);session.astrologyQuestionSelection[astrologyQuestionKey(q)]=true;writeCandidateSettings(session,'astro:'+astrologyQuestionKey(q),q.pack,settings);});renderOptions(root);
    }}});}
    const rememberAstrologyQuestionSelection=box=>{
      const index=Number(box.dataset.astrologyQuestion),question=session.astrologyVisibleQuestions?.[index];
      if(!question)return;
      session.astrologyQuestionSelection ||= {};
      session.astrologyQuestionSelection[astrologyQuestionKey(question)]=!!box.checked;
    };
    const syncAstrologyCategoryBoxes=()=>{
      const questions=Array.from(drawer.querySelectorAll('[data-astrology-question]'));
      const syncToggle=(toggle,items)=>{
        const checked=items.filter(box=>box.checked).length;
        toggle.checked=items.length>0&&checked===items.length;
        toggle.indeterminate=checked>0&&checked<items.length;
      };
      drawer.querySelectorAll('[data-astrology-category-toggle]').forEach(toggle=>{
        const category=toggle.dataset.astrologyCategoryToggle;
        syncToggle(toggle,[...toggle.closest('.relphi-astrology-question-group').querySelectorAll('[data-astrology-question]')]);
      });
      const master=drawer.querySelector('[data-astrology-category-master]');
      if(master)syncToggle(master,questions);
    };
    drawer.querySelectorAll('[data-astrology-question]').forEach(box=>box.addEventListener('change',()=>{rememberAstrologyQuestionSelection(box);syncAstrologyCategoryBoxes();}));
    drawer.querySelectorAll('[data-astrology-category-toggle]').forEach(toggle=>toggle.addEventListener('change',()=>{
      const category=toggle.dataset.astrologyCategoryToggle;
      toggle.closest('.relphi-astrology-question-group').querySelectorAll('[data-astrology-question]').forEach(box=>{box.checked=toggle.checked;rememberAstrologyQuestionSelection(box);});
      syncAstrologyCategoryBoxes();
    }));
    drawer.querySelector('[data-astrology-category-master]')?.addEventListener('change',event=>{
      drawer.querySelectorAll('[data-astrology-question]').forEach(box=>{box.checked=event.target.checked;rememberAstrologyQuestionSelection(box);});
      syncAstrologyCategoryBoxes();
    });
    drawer.querySelector('#relphiSelectAllQuestions')?.addEventListener('change',()=>{drawer.querySelectorAll('[data-astrology-question]').forEach(rememberAstrologyQuestionSelection);syncAstrologyCategoryBoxes();});
    syncAstrologyCategoryBoxes();
    drawer.querySelector('[data-astrology-more]')?.addEventListener('toggle',event=>{session.astrologyMore=event.currentTarget.open;});
    drawer.querySelector('[data-astrology-evidence-disclosure]')?.addEventListener('toggle',event=>{session.astrologyEvidenceOpen=event.currentTarget.open;});
    drawer.querySelector('[data-astrology-advanced]')?.addEventListener('toggle',event=>{session.astrologyAdvanced=!!event.currentTarget.open;});
    drawer.querySelector('[data-astrology-house-system]')?.addEventListener('change',event=>{window.RelphiSkyConnector?.setHouseSystem?.(event.target.value);session.astrologyAdvanced=true;session.astrologyAnalysis=null;session.astrologyResolved=null;renderOptions(root);});
    drawer.querySelectorAll('[data-astrology-sky-source]').forEach(select=>select.addEventListener('change',()=>{
      const slot=select.dataset.astrologySkySource==='B'?'B':'A';
      session[slot==='B'?'astrologySkyBSource':'astrologySkyASource']=select.value||'here-now';
      invalidateAstrologyConnection(session);
      renderOptions(root,{preserveScroll:true});
    }));
    drawer.querySelector('#relphiConnectSky')?.addEventListener('click',async()=>{
      const button=drawer.querySelector('#relphiConnectSky'),count=Math.max(1,Math.min(2,Number(session.astrologySkyCount)||1)),mode=count>1?'AB':'A';
      const status=drawer.querySelector('[data-astrology-sky-status]');
      if(button){button.disabled=true;button.textContent='Preparing…'} if(status)status.textContent='Resolving the selected sky'+(mode==='AB'?'s':'')+'…';
      try{
        const houseSystem=window.RelphiSkyConnector?.houseSystem?.()||'whole-sign',bridge=optionsBridge();
        const resolve=async source=>{const sky=await astrologyResolveSource(source,houseSystem);if(source==='here-now')return sky;try{return bridge.resolveSkyHouses(sky,houseSystem);}catch(error){const placements=clone(sky.placements||sky.positions||sky.points||sky.bodies||{});for(const item of Object.values(placements)){if(item&&typeof item==='object'){delete item.house;delete item.houseNumber;delete item.houseSystem;}}for(const key of ['_houseCusps','_houseSystem','_houseCalculation'])delete placements[key];return {...sky,placements,houseSystem,houseError:error.message};}};
        const skyA=await resolve(session.astrologySkyASource||'here-now');
        const skyB=mode==='AB'?await resolve(session.astrologySkyBSource||'here-now'):null;
        if(optionsSession!==session||session.path!=='astro'||!configuringCrafted())return;
        session.astrologyResolved={mode,skyA,skyB,houseSystem,resolvedAt:new Date().toISOString()};
        session.astrologyQuestionSelection={};
        session.astrologyAnalysis=astrologyAnalyzeResolved(skyA,skyB);
        draft.labels=session.astrologyAnalysis.questions.slice(0,3).map(q=>q.text);
        if(!draft.labels.length)draft.labels=['Astrological surface · 1','Astrological surface · 2','Astrological surface · 3'];
        draft.positionPacks=['full','full','full'];draft.templateId='';draft.basedOnTemplateId='';draft.templateName='Astrological Tarot Reading';
        window.RELPHI_ASTROLOGICAL_TAROT_CONTEXT=clone(session.astrologyResolved);
        window.dispatchEvent(new CustomEvent('relphi:astrological-tarot-skies-ready',{detail:clone(session.astrologyResolved)}));
        if(status)status.textContent=(skyA.name||'Sky A')+(skyB?' + '+(skyB.name||'Sky B'):'')+' ready.';
        renderOptions(root);

      }catch(error){if(status)status.textContent=error.message||'The selected sky could not be prepared.';showBoardToast(error.message||'The selected sky could not be prepared.',{title:'Astrological Tarot Reading',duration:6200})}
      finally{if(button?.isConnected){button.disabled=false;button.textContent=session.astrologyAnalysis?'Refresh':count>1?'Use skies':'Use sky'}}
    });

    drawer.querySelectorAll('[data-template-id]').forEach(button=>button.addEventListener('click',()=>{
      const chosen=templateById(button.dataset.templateId);
      if(chosen&&!hasCards){hydrateTemplateDraft(draft,chosen);renderOptions(root);root.querySelector('[data-template-id="'+CSS.escape(chosen.id)+'"]')?.focus({preventScroll:true});}
    }));
    drawer.querySelector('#relphiModifyTemplate')?.addEventListener('click',()=>{
      const chosen=templateById(draft.templateId||draft.basedOnTemplateId);
      if(!chosen||hasCards)return;
      session.pathDrafts ||= {};
      session.pathDrafts.templates=clone(draft);
      const bespokeDraft=clone(draft);
      bespokeDraft.templateId='';
      bespokeDraft.basedOnTemplateId=chosen.id;
      bespokeDraft.templateName='Unnamed Template';
      bespokeDraft.labels=chosen.positions.slice().sort((a,b)=>a.drawOrder-b.drawOrder).map(item=>item.label);
      bespokeDraft.positionPacks=chosen.positions.slice().sort((a,b)=>a.drawOrder-b.drawOrder).map(item=>String(item.drawScope||''));
      bespokeDraft.positionSettings=[];
      bespokeDraft.pack=chosen.rules?.drawScope||bespokeDraft.pack||'full';
      bespokeDraft.reversals=chosen.rules?.allowReversals!==false;
      bespokeDraft.repeats=!!chosen.rules?.allowRepeats;
      session.path='bespoke';
      session.pathCollapsed=false;
      session.draft=bespokeDraft;
      session.pathDrafts.bespoke=clone(bespokeDraft);
      applyTemplateAppearance(chosen,root);
      syncTransformEditingAvailability(root);
      renderOptions(root,{preserveScroll:false});
      showBoardToast('A Bespoke copy is ready to modify. Save it with a name if you want to keep it, or simply continue.',{title:'Template copied',duration:5200});
    });

    const labelsList=drawer.querySelector('#relphiPositionLabels');
    const refreshBespokeLabels=()=>{
      if (!labelsList?.isConnected) return;
      labelsList.innerHTML=labelsMarkup(draft.labels,draft);
      bespokeToolbar?.sync();
      const add=drawer.querySelector('#relphiAddPosition');
      if (add) add.disabled=hasCards || draft.labels.length>=MAX_POSITIONS;
      drawer.querySelector('.relphi-referent-review')?.remove();
    };
    labelsList?.addEventListener('input',event=>{
      const row=event.target.closest('.relphi-label-row');
      if (!row || !event.target.matches('[data-position-label]')) return;
      const index=Number(row.dataset.labelRow);
      while (draft.labels.length<=index) draft.labels.push('');
      draft.labels[index]=event.target.value;
      markQuestionEditCustom(drawer,draft);
    });
    labelsList?.addEventListener('click',event=>{
      const mover=event.target.closest('[data-move-label]');
      if(mover){
        const from=Number(mover.dataset.labelIndex),to=mover.dataset.moveLabel==='up'?from-1:from+1;
        if(to>=0&&to<draft.labels.length){
          [draft.labels[from],draft.labels[to]]=[draft.labels[to],draft.labels[from]];
          draft.positionPacks ||= []; [draft.positionPacks[from],draft.positionPacks[to]]=[draft.positionPacks[to],draft.positionPacks[from]];
          draft.positionSettings ||= []; [draft.positionSettings[from],draft.positionSettings[to]]=[draft.positionSettings[to],draft.positionSettings[from]];
          markQuestionEditCustom(drawer,draft);renderOptions(root);
        }
        return;
      }
      const button=event.target.closest('[data-remove-label]');
      if (!button) return;
      const index=Number(button.dataset.removeLabel);
      draft.labels.splice(index,1);
      draft.positionPacks?.splice?.(index,1);
      draft.positionSettings?.splice?.(index,1);
      markQuestionEditCustom(drawer,draft); renderOptions(root);
    });
    const bespokeToolbar=session.path==='bespoke'?bindQuestionSettingsToolbar(drawer,{
      labels:()=>draft.labels,defaults:()=>bespokeDefaultQuestionSettings(draft),
      read:i=>normalizedBespokeQuestionSettings(draft,i),
      write:(i,patch)=>{draft.positionSettings ||= [];draft.positionPacks ||= [];draft.positionSettings[i]={...normalizedBespokeQuestionSettings(draft,i),...patch};draft.positionPacks[i]=draft.positionSettings[i].pack;if(patch.pack)draft.pack='question-by-question';},
      onSelection:selected=>{const any=selected.length>0,all=selected.length===draft.labels.length,up=drawer.querySelector('#relphiMoveQuestionsUp'),down=drawer.querySelector('#relphiMoveQuestionsDown'),del=drawer.querySelector('#relphiDeleteQuestions');if(up)up.disabled=!any||all||selected[0]===0;if(down)down.disabled=!any||all||selected[selected.length-1]===draft.labels.length-1;if(del)del.disabled=!any;},
      importOptions:{capacity:()=>MAX_POSITIONS-(draft.labels.length===1&&!draft.labels[0].trim()?0:draft.labels.length),onImport:rows=>{
        if(draft.labels.length===1&&!draft.labels[0].trim()){draft.labels=[];draft.positionPacks=[];draft.positionSettings=[];}
        const offset=draft.labels.length,defaults=bespokeDefaultQuestionSettings(draft);
        draft.positionPacks ||= [];draft.positionSettings ||= [];
        rows.forEach(row=>{const settings=importedQuestionSettings(row,defaults,offset);draft.labels.push(row.text);draft.positionPacks.push(settings.pack);draft.positionSettings.push(settings);});
        markQuestionEditCustom(drawer,draft);renderOptions(root);
      }},
      onChange:()=>markQuestionEditCustom(drawer,draft)
    }):null;
    const selectedQuestionIndexes=()=>bespokeToolbar?.selected()||[];
    drawer.querySelector('#relphiCopyBespokeQuestions')?.addEventListener('click',async event=>{
      const button=event.currentTarget;
      const text=bespokeQuestionsClipboardText(draft);
      const ok=await writeDrawingBoardClipboard(text);
      button.textContent=ok?'Copied':'Copy failed';
      button.setAttribute('aria-label',ok?'Bespoke questions copied':'Copy Bespoke questions failed');
      window.setTimeout(()=>{
        if(!button.isConnected)return;
        button.textContent='';
        button.setAttribute('aria-label','Copy all Bespoke questions and advanced settings');
      },1200);
    });
    const moveSelectedQuestions=direction=>{const selected=selectedQuestionIndexes();if(!selected.length)return;const order=Array.from({length:draft.labels.length},(_,i)=>i);if(direction<0){for(const i of selected){const p=order.indexOf(i);if(p>0&&!selected.includes(order[p-1]))[order[p-1],order[p]]=[order[p],order[p-1]]}}else{for(const i of selected.slice().reverse()){const p=order.indexOf(i);if(p<order.length-1&&!selected.includes(order[p+1]))[order[p],order[p+1]]=[order[p+1],order[p]]}}draft.labels=order.map(i=>draft.labels[i]);draft.positionPacks=(draft.positionPacks||[]).length?order.map(i=>draft.positionPacks[i]):[];draft.positionSettings=(draft.positionSettings||[]).length?order.map(i=>draft.positionSettings[i]):[];markQuestionEditCustom(drawer,draft);renderOptions(root)};
    drawer.querySelector('#relphiMoveQuestionsUp')?.addEventListener('click',()=>moveSelectedQuestions(-1));
    drawer.querySelector('#relphiMoveQuestionsDown')?.addEventListener('click',()=>moveSelectedQuestions(1));
    drawer.querySelector('#relphiDeleteQuestions')?.addEventListener('click',()=>{const selected=new Set(selectedQuestionIndexes());if(!selected.size)return;draft.labels=draft.labels.filter((_,i)=>!selected.has(i));draft.positionPacks=(draft.positionPacks||[]).filter((_,i)=>!selected.has(i));draft.positionSettings=(draft.positionSettings||[]).filter((_,i)=>!selected.has(i));if(!draft.labels.length)draft.labels=[''];markQuestionEditCustom(drawer,draft);renderOptions(root)});
    drawer.querySelector('#relphiAddPosition')?.addEventListener('click',()=>{
      if (draft.labels.length>=MAX_POSITIONS) return;
      const defaults=bespokeDefaultQuestionSettings(draft);
      draft.labels.push(''); draft.positionPacks?.push?.(defaults.pack||'full'); draft.positionSettings ||= []; draft.positionSettings.push({...defaults,linkTo:''}); markQuestionEditCustom(drawer,draft); renderOptions(root);
    });
    drawer.querySelector('#relphiTemplateName')?.addEventListener('input',event=>{draft.templateName=event.target.value.slice(0,60);event.target.classList.toggle('is-unnamed',draft.templateName==='Unnamed Template');});
    drawer.querySelector('#relphiSaveTemplate')?.addEventListener('click',()=>saveDraftTemplate(root));

    function appendBuildingSuggestions(questions,packs){
      session.suggestionPacks ||= [];session.blockSelection ||= {};
      questions.forEach((question,i)=>{const value=String(question||'').trim();if(!value||session.suggestions.includes(value)||session.suggestions.length>=MAX_POSITIONS)return;session.blockSelection[session.suggestions.length]=true;session.suggestions.push(value);session.suggestionPacks.push(packs[i]||'full');});
    }
    function addBuildingAuthoredQuestion(){
      if(!buildingHasSelection(session))return false;
      const input=drawer.querySelector('#relphiBuildingQuestion'),value=String(input?.value||'').trim();
      if(!value)return false;
      if(session.suggestions.length>=MAX_POSITIONS)return false;
      appendBuildingSuggestions([value],[bespokeDefaultQuestionSettings(draft).pack||'full']);
      session.blockQuestionText='';if(input)input.value='';return true;
    }
    if(session.path==='blocks'){
      bindBuildingPickers(drawer,session);
      const input=drawer.querySelector('#relphiBuildingQuestion');
      input?.addEventListener('input',()=>{session.blockQuestionText=input.value;});
      input?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();if(addBuildingAuthoredQuestion())renderOptions(root);}});
      drawer.querySelector('#relphiAddBuildingQuestion')?.addEventListener('click',()=>{if(addBuildingAuthoredQuestion())renderOptions(root);});
    }
    drawer.querySelector('#relphiBuildQuestions')?.addEventListener('click',()=>{
      if(!buildingHasSelection(session))return;
      addBuildingAuthoredQuestion();
      const generated=buildingReferentSuggestions(session);
      appendBuildingSuggestions(generated.map(item=>item.question),generated.map(item=>item.pack));
      renderOptions(root);
    });

    const surfaceChoiceInputs=Array.from(drawer.querySelectorAll('[data-surface-choice]'));
    const surfaceSelectAll=drawer.querySelector('[data-surface-select-all]');
    const surfaceSelectAllBottom=drawer.querySelector('[data-surface-select-all-bottom]');
    const surfaceReadiness=drawer.querySelector('[data-surface-readiness]');
    drawer.querySelectorAll('[data-sacred-card-source]').forEach(input=>input.addEventListener('change',()=>{
      if(input.checked)session.sacredCardSource=input.value==='physical'?'physical':'digital';
      const sourceStatus=drawer.querySelector('[data-surface-source-status]');
      if(sourceStatus)sourceStatus.textContent=session.sacredCardSource==='physical'?'Physical':'Digital';
    }));
    const syncSurfaceSelectionUi=()=>{
      const count=selectedSurfaceKinds(session).length;
      if(surfaceSelectAll){
        surfaceSelectAll.checked=count===SURFACE_DRAW_KEYS.length;
        surfaceSelectAll.indeterminate=count>0&&count<SURFACE_DRAW_KEYS.length;
      }
      if(surfaceReadiness){
        const ready=count>0;
        surfaceReadiness.classList.toggle('is-ready',ready);
        surfaceReadiness.querySelector('[data-readiness-step="questions"]')?.classList.toggle('is-complete',ready);
        const readyStep=surfaceReadiness.querySelector('[data-readiness-step="ready"]');
        readyStep?.classList.toggle('is-complete',ready);
        readyStep?.classList.toggle('is-success',ready);
        const questionStatus=surfaceReadiness.querySelector('[data-surface-question-status]');
        const readyStatus=surfaceReadiness.querySelector('[data-surface-ready-status]');
        const title=surfaceReadiness.querySelector('[data-surface-readiness-title]');
        const detail=surfaceReadiness.querySelector('[data-surface-readiness-detail]');
        const selectAllBottom=surfaceReadiness.querySelector('[data-surface-select-all-bottom]');
        if(questionStatus)questionStatus.textContent=ready?count+' selected':'Choose 1+';
        if(readyStatus)readyStatus.textContent=ready?'Minimum met':'Waiting';
        if(title)title.textContent=ready?'✓ Ready to begin':'↑ Choose at least one question above';
        if(detail)detail.textContent=ready?(count+' question'+(count===1?'':'s')+' selected · minimum met'):'One question is enough to craft the reading.';
        if(selectAllBottom)selectAllBottom.hidden=ready;
      }
      const start=drawer.querySelector('#relphiApplyOptions');
      if(start&&session.path==='surface')start.disabled=!count;
    };
    surfaceChoiceInputs.forEach(input=>input.addEventListener('change',()=>{
      session.surfaceSelected ||= {};
      session.surfaceSelected[input.dataset.surfaceChoice]=input.checked;
      syncSurfaceSelectionUi();
    }));
    const setAllSurfaceChoices=checked=>{
      session.surfaceSelected ||= {};
      SURFACE_DRAW_KEYS.forEach(kind=>{session.surfaceSelected[kind]=!!checked;});
      surfaceChoiceInputs.forEach(input=>{input.checked=!!checked;});
      if(surfaceSelectAll){
        surfaceSelectAll.checked=!!checked;
        surfaceSelectAll.indeterminate=false;
      }
      syncSurfaceSelectionUi();
    };
    surfaceSelectAll?.addEventListener('change',()=>setAllSurfaceChoices(surfaceSelectAll.checked));
    surfaceSelectAllBottom?.addEventListener('click',()=>setAllSurfaceChoices(true));
    syncSurfaceSelectionUi();

    drawer.querySelectorAll('[data-suggestion-text]').forEach(input=>input.addEventListener('input',()=>{
      session.suggestions[Number(input.dataset.suggestionText)]=input.value;
    }));
    if(session.path==='blocks'){
      const blockKey=i=>'block:'+i+':'+session.suggestions[i];
      bindQuestionSettingsToolbar(drawer,{labels:()=>session.suggestions,defaults:()=>bespokeDefaultQuestionSettings(draft),read:i=>candidateSettings(session,blockKey(i),session.suggestionPacks?.[i]||'full'),write:(i,patch)=>writeCandidateSettings(session,blockKey(i),session.suggestionPacks?.[i]||'full',patch),onSelection:indexes=>{session.blockSelection=Object.fromEntries(session.suggestions.map((_,i)=>[i,indexes.includes(i)]));const count=drawer.querySelector('[data-block-review-count]');if(count)count.textContent=indexes.length+' / '+session.suggestions.length;},onChange:(_patch,indexes)=>indexes.forEach(i=>{const label=drawer.querySelector('[data-suggestion-use="'+i+'"]')?.closest('label')?.querySelector('.relphi-suggestion-copy small');if(label)label.textContent=packLabel(candidateSettings(session,blockKey(i),session.suggestionPacks?.[i]||'full').pack);}),importOptions:{allowLinks:false,capacity:()=>MAX_POSITIONS-session.suggestions.length,onImport:items=>{
        if(!buildingHasSelection(session))return;
        items.forEach(item=>{const i=session.suggestions.length,settings=importedQuestionSettings(item,bespokeDefaultQuestionSettings(draft),i);session.suggestions.push(item.text);session.suggestionPacks.push(settings.pack);writeCandidateSettings(session,blockKey(i),settings.pack,settings);});
        renderOptions(root);
      }}});
    }
    const commitSelectedSuggestions=()=>{
      const chosen=session.suggestions.map((_,index)=>index).filter(index=>session.blockSelection?.[index]!==false).map(index=>{
        return {text:String(session.suggestions[index]||'').trim(),...candidateSettings(session,'block:'+index+':'+session.suggestions[index],session.suggestionPacks?.[index]||'full')};
      }).filter(item=>item.text).slice(0,MAX_POSITIONS);
      if (!chosen.length) return false;
      draft.labels=chosen.map(item=>item.text);
      draft.positionPacks=chosen.map(item=>item.pack);
      draft.positionSettings=chosen.map(item=>({...item}));
      draft.templateId='';
      draft.basedOnTemplateId='';
      draft.templateName='';
      return true;
    };


     drawer.querySelector('#relphiCancelOptions')?.addEventListener('click',()=>cancelBoardSettings(root));
    drawer.querySelector('#relphiApplyOptions')?.addEventListener('click',()=>{
      if (session.path==='surface' && !prepareSurfaceDraft(session)) return;
      if(session.path==='blocks'){
        if(!buildingHasSelection(session)){showBoardToast('Choose at least one Building Block.',{title:'Building Blocks'});return;}
        addBuildingAuthoredQuestion();
        if(!commitSelectedSuggestions()){showBoardToast('Write, import, or surface at least one question and select it.',{title:'Building Blocks'});return;}
      }
      if(session.path==='astro'){
        const chosen=Array.from(drawer.querySelectorAll('[data-astrology-question]')).filter(box=>box.checked).map(box=>session.astrologyVisibleQuestions?.[Number(box.dataset.astrologyQuestion)]).filter(Boolean).map(q=>({...q,...candidateSettings(session,'astro:'+astrologyQuestionKey(q),q.pack)}));
        const own=String(drawer.querySelector('[data-astrology-own-question]')?.value||session.astrologyOwnQuestion||'').trim();
        const ownSettings=candidateSettings(session,'astro:own',''),ownPack=ownSettings.pack;
        if(own&&!ownPack){showBoardToast('Choose a sub-pack for your authored question.',{title:'Astrological Tarot Reading',duration:4200});drawer.querySelector('[data-astrology-own-question]')?.focus();return}
        if(own)chosen.push({text:own,...ownSettings,source:'authored'});
        if(!chosen.length){showBoardToast('Select at least one suggested question or write your own.',{title:'Astrological Tarot Reading',duration:4200});return}
        const accepted=chosen.slice(0,MAX_POSITIONS);draft.labels=accepted.map(q=>q.text);draft.positionPacks=accepted.map(q=>q.pack||'full');draft.positionSettings=accepted.map(q=>({pack:q.pack||'full',cardCount:q.cardCount||1,reversals:q.reversals!==false,repeats:!!q.repeats,source:q.source||'suggested'}));draft.templateId='';draft.basedOnTemplateId='';draft.templateName='Astrological Tarot Reading';session.astrologyChosenQuestions=accepted.map(q=>({text:q.text,pack:q.pack||'full',source:q.source||'suggested',...(q.proposition?{proposition:q.proposition}:{})}));
      }
      applyOptions(root);
    });
  }

  function saveDraftTemplate(root) {
    if (!optionsSession) return;
    const draft=optionsSession.draft;
    const requested=String(draft.templateName || '').trim() || 'Unnamed Template';
    if (!draft.labels.length) return;
    const existing=readCustomTemplates();
    let name=requested;
    if(requested==='Unnamed Template'){
      const names=new Set(existing.map(item=>String(item.name||'')));
      let modifier=2;
      while(names.has(name)) name='Unnamed Template '+modifier++;
    }
    draft.templateName=name;
    const based=templateById(draft.templateId || draft.basedOnTemplateId);
    const positions=(based?.positions?.length===draft.labels.length ? clone(based.positions) : genericPositions(draft.labels));
    positions.forEach((item,index)=>{ item.label=draft.labels[index] || `Position ${index+1}`; item.drawOrder=index+1; });
    const id=`custom-${slug(name)}-${draft.labels.length}`;
    const custom={version:1,id,name,cardCount:draft.labels.length,source:'custom',editable:true,basedOn:based?.id||null,positions,rules:{allowReversals:draft.reversals,allowRepeats:draft.repeats,drawScope:(draft.pack==='question-by-question'?'full':draft.pack)},appearance:templateAppearanceFromSnapshot()};
    const items=existing.filter(item=>item.id!==id);
    items.push(custom); writeCustomTemplates(items);
    draft.templateId=id;
    draft.basedOnTemplateId=id;
    renderOptions(root);
  }

  function resetBoardFromOptions(root) {
    return resetBoardGlobal(root);
  }

  function resetBoardGlobal(root=panel(),{openSettings=false,conclude=false}={}) {
    if(!root||(!conclude&&readingActive()))return false;
    const bridge=optionsBridge(),previous=bridge?.capture?.();
    if(!previous)return false;
    openTool='';surfaceReadingSession=null;recursionSession=null;recursionPortalLevel=0;
    selectedReadingIndex=-1;attuneIndex=-1;optionsSession=null;freeSettingsSession=null;settingsBaseline=null;
    settingsOpen=false;settingsMode='free';boardSetupConfirmed=false;boardConfigurationOpen=false;
    document.querySelector('.relphi-surface-question-composer')?.remove();
    document.querySelector('.relphi-clarifier-modal')?.remove();
    root.querySelector('.relphi-board-toast')?.remove();
    dismissReadingRecord(root);
    closeAttune();closeFocus({acknowledge:false,advanceSurface:false});
    removeSacredResumeGate(root);sacredResumeGateHandled=true;
    delete window.RELPHI_ASTROLOGICAL_TAROT_CONTEXT;
    const next={...previous,rowSacredMethod:'',shortList:[],shortListSelection:[],shortListSelectMode:false,shortListPositionLabels:[],shortListPositionCardIds:[],shortListName:'',shortListNotes:'',
      rowEnvelopeLayout:{},rowCardTransforms:{},rowLayoutSpacingAccepted:false,rowPositionMeta:[],rowActiveLayout:null,rowLayoutLocked:false,rowLayoutDesignMode:false,rowCardReversals:{},rowCardManual:[],rowCardFaceDown:[],
      rowDrawScope:conclude?(previous.rowDrawScope||'full'):'full',rowTagQuery:conclude?(previous.rowTagQuery||''):'',rowSelectedTags:conclude?(previous.rowSelectedTags||[]):[],rowTagMatchMode:conclude?(previous.rowTagMatchMode||'any'):'any',rowAllowRepeats:conclude&&!!previous.rowAllowRepeats,rowAllowReversals:!conclude||previous.rowAllowReversals!==false,
      rowZoom:1,rowPanX:0,rowPanY:0,rowTransformTarget:0,rowShuffled:false,rowShuffleCount:0,rowDeckPrepared:false,rowEnvelopeArt:{},customCardArt:{},cardRowBoardOpen:true};
    if(!conclude){const prefs=safeLocalJson('relphiFreeDrawPreferences',{})||{};Object.assign(next,{rowDrawScope:prefs.pack||'full',rowSelectedTags:prefs.keywordTags||[],rowTagMatchMode:prefs.keywordMatchMode||'any',rowAllowRepeats:!!prefs.repeats,rowAllowReversals:prefs.reversals!==false});const background=boardBackgroundDefault();Object.assign(next,{rowEnvelopeColor:'#f3f0ea',rowEnvelopeImage:'',rowTableColor:String(background.color||'#7d1f28'),rowTableImage:background.mode==='image'?String(background.image||''):'',rowSnapEnabled:true,rowSnapGrid:'one-eighth',rowRotationSnapEnabled:true,rowRotationSnapDegrees:15});}
    boardOpen=true;root.hidden=false;root.removeAttribute('hidden');writeStickerVisibility(false);
    if(!bridge.restore(next,{clearHistory:true}))return false;
    setBoardMode(root,'board');
    if(openSettings)openBoardSettings(root);else enhance(root);
    return true;
  }

  function boardHasCraftedStructure(root = panel()) {
    const snap=currentSnapshot()||{},state=currentPrefabState()||{};
    return !!(
      state.activeLayout?.id ||
      snap.rowActiveLayout?.id ||
      (Array.isArray(snap.shortListPositionLabels)&&snap.shortListPositionLabels.some(label=>String(label||'').trim())) ||
      (Array.isArray(snap.rowPositionMeta)&&snap.rowPositionMeta.length)
    );
  }

  function setBoardMode(root=panel(),mode='board') {
    root?.classList.toggle('relphi-referents-mode',mode==='referents');
  }
  function closeOptions(root = panel()) {
    cancelBoardSettings(root);
  }
  function openOptions(root = panel(),path='bespoke') {
    if(!root||readingActive()||!READING_METHOD_ICONS[path]||path==='free')return false;
    dismissReadingRecord(root);
    if(settingsOpen&&!configuringCrafted())cancelBoardSettings(root);
    settingsOpen=true;
    ensureSettingsTransaction(root);
    settingsMode='crafted';
    beginOptionsSession();
    if(optionsSession.path!==path)switchOptionsPath(optionsSession,path);
    optionsSession.pathCollapsed=false;
    renderBoardSettings(root);
    if(path==='bespoke')root.querySelector('[data-position-label="0"]')?.focus();
    return true;
  }

  function expandBespokeDraftForLaunch(draft) {
    const source=clone(draft);
    const labels=Array.isArray(source.labels)?source.labels:[];
    const entries=labels.map((label,index)=>{
      const settings=normalizedBespokeQuestionSettings(source,index);
      const linkedIndex=settings.linkTo===''||settings.linkTo==null?null:Number(settings.linkTo);
      const linked=Number.isInteger(linkedIndex)&&linkedIndex>=0&&linkedIndex<labels.length&&linkedIndex!==index;
      return {
        index,
        text:String(label||'').trim() || 'Question '+(index+1),
        settings,
        linkedIndex:linked?linkedIndex:null,
        count:linked?1:Math.max(1,Math.min(12,Math.trunc(Number(settings.cardCount)||1)))
      };
    });
    const starts=[];
    let total=0;
    entries.forEach(entry=>{starts[entry.index]=total;total+=entry.count;});
    if(total>MAX_POSITIONS)return {draft:null,total};

    const next={...source,labels:[],positionPacks:[],positionSettings:[]};
    entries.forEach(entry=>{
      const linkedStart=entry.linkedIndex==null?null:starts[entry.linkedIndex];
      for(let offset=0;offset<entry.count;offset++){
        next.labels.push(entry.count>1?entry.text+' · Card '+(offset+1)+' of '+entry.count:entry.text);
        next.positionPacks.push(entry.settings.pack||'full');
        next.positionSettings.push({
          ...entry.settings,
          cardCount:1,
          linkTo:Number.isInteger(linkedStart)?String(linkedStart):'',
          questionText:entry.text,
          questionIndex:entry.index,
          questionCardIndex:offset,
          questionCardCount:entry.count
        });
      }
    });
    if(next.positionPacks.some((pack,index)=>pack!==next.positionPacks[0]))next.pack='question-by-question';
    return {draft:next,total};
  }

  function draftPrefab(draft) {
    const based=templateById(draft.templateId || draft.basedOnTemplateId);
    if(draft.templateId && based){
      const canonical=clone(based);
      canonical.rules={
        ...(canonical.rules||{}),
        allowReversals:draft.reversals,
        allowRepeats:draft.repeats,
        drawScope:draft.pack||canonical.rules?.drawScope||'full'
      };
      return canonical;
    }
    const labels=draft.labels.slice(0,MAX_POSITIONS).map((value,index)=>String(value || `Position ${index+1}`).trim());
    const positionPacks=(draft.positionPacks||[]).slice(0,labels.length).map(value=>String(value||''));
    if (based && based.positions.length===labels.length) {
      const next=clone(based);
      next.positions.forEach((item,index)=>{const ps=draft.positionSettings?.[index]||{};item.label=labels[index];item.drawOrder=index+1;item.drawScope=positionPacks[index]||ps.pack||item.drawScope||'';item.allowReversals=ps.reversals ?? draft.reversals;item.allowRepeats=ps.repeats ?? draft.repeats;item.cardCount=Math.max(1,Number(ps.cardCount)||1);item.linkTo=String(ps.linkTo??'');item.questionText=String(ps.questionText||labels[index]||'');item.questionIndex=Number.isInteger(ps.questionIndex)?ps.questionIndex:index;item.questionCardIndex=Math.max(0,Number(ps.questionCardIndex)||0);item.questionCardCount=Math.max(1,Number(ps.questionCardCount)||1);});
      next.rules={allowReversals:draft.reversals,allowRepeats:draft.repeats,drawScope:draft.pack};
      if (!draft.templateId) next.appearance=templateAppearanceFromSnapshot();
      if (!draft.templateId) {
        next.id='custom-active';
        next.name=draft.templateName || 'Custom';
        next.source='custom';
        next.editable=true;
        next.basedOn=based.id;
      }
      return next;
    }
    const positions=genericPositions(labels);
    positions.forEach((item,index)=>{const ps=draft.positionSettings?.[index]||{};item.drawScope=positionPacks[index]||ps.pack||'';item.allowReversals=ps.reversals ?? draft.reversals;item.allowRepeats=ps.repeats ?? draft.repeats;item.cardCount=Math.max(1,Number(ps.cardCount)||1);item.linkTo=String(ps.linkTo??'');item.questionText=String(ps.questionText||labels[index]||'');item.questionIndex=Number.isInteger(ps.questionIndex)?ps.questionIndex:index;item.questionCardIndex=Math.max(0,Number(ps.questionCardIndex)||0);item.questionCardCount=Math.max(1,Number(ps.questionCardCount)||1);});
    return {version:1,id:'custom-active',name:draft.templateName || 'Custom',cardCount:labels.length,source:'custom',editable:true,basedOn:based?.id||null,positions,rules:{allowReversals:draft.reversals,allowRepeats:draft.repeats,drawScope:draft.pack},appearance:templateAppearanceFromSnapshot()};
  }

  function applyDrawSettings(draft) {
    const bridge=optionsBridge(); if (!bridge) return;
    const snap=bridge.capture();
    snap.rowDrawScope=draft.pack;
    snap.rowSelectedTags=draft.pack==='tags' ? (draft.keywordTags||[]).slice() : [];
    snap.rowTagMatchMode=draft.keywordMatchMode==='all' ? 'all' : 'any';
    snap.rowAllowRepeats=!!draft.repeats;
    snap.rowAllowReversals=!!draft.reversals;
    bridge.restore(snap);
  }
  // Decision prompts use the felt itself, not a floating notification card.
  function createFeltPrompt(root,title,message,buttons,{deckPreparation=false}={}){
    const workspace=root?.querySelector('.card-row-workspace');if(!workspace)return null;
    const stage=document.createElement('section');
    stage.className='relphi-felt-prompt'+(deckPreparation?' relphi-deck-fan-dialog relphi-prepare-deck':'');
    stage.setAttribute('role','group');stage.setAttribute('aria-label',title);
    stage.innerHTML='<h2>'+escapeHtml(title)+'</h2><p>'+escapeHtml(message)+'</p><div class="relphi-fan-footer">'+buttons+'</div>';
    workspace.append(stage);return stage;
  }
  function dismissReadingRecord(root=panel()){root?.querySelector('[data-reading-record-prompt]')?.remove();}
  function showReadingRecordPrompt(root,record){
    dismissReadingRecord(root);
    const stage=createFeltPrompt(root,'Reading record','Your reading is concluded. Save its method and results if you wish.','<button type="button" data-record-download class="primary">Download record</button><button type="button" data-record-dismiss>Dismiss</button>');
    if(!stage)return;
    stage.dataset.readingRecordPrompt='';
    stage.querySelector('[data-record-download]').onclick=()=>{stage.remove();optionsBridge()?.downloadConcludedRecord?.(record);};
    stage.querySelector('[data-record-dismiss]').onclick=()=>stage.remove();
    stage.querySelector('[data-record-download]').focus();
    setTimeout(()=>stage.remove(),30000);
  }
  function showBoardToast(message,{title='Reading ready',duration=7600,actionLabel='',onAction=null}={}) {
    const root=panel();
    if (!root || !message) return;
    root.querySelector('.relphi-board-toast')?.remove();
    const toast=document.createElement('aside');
    toast.className='relphi-board-toast';
    toast.setAttribute('role','status');
    toast.innerHTML='<button type="button" class="relphi-board-toast-close" aria-label="Dismiss">×</button><span class="eyebrow">'+escapeHtml(title)+'</span><p>'+escapeHtml(message)+'</p>'+(actionLabel?'<button type="button" class="relphi-board-toast-action">'+escapeHtml(actionLabel)+'</button>':'');
    root.appendChild(toast);
    const remove=()=>toast.remove();
    toast.querySelector('.relphi-board-toast-close')?.addEventListener('click',remove);
    toast.querySelector('.relphi-board-toast-action')?.addEventListener('click',()=>{
      remove();
      if (typeof onAction==='function') onAction();
    });
    if (duration>0) setTimeout(()=>{ if (toast.isConnected) remove(); },duration);
    return toast;
  }

  function recursionLayout() {
    const layout=currentPrefabState().activeLayout || {};
    return [RECURSION_ID,LEGACY_RECURSION_ID].includes(layout.id) || [RECURSION_ID,LEGACY_RECURSION_ID].includes(layout.basedOn) ? layout : null;
  }
  function recursionActive() { return !!recursionLayout(); }
  function recursionDepthCount(){return Math.max(1,...(recursionLayout()?.positions||[]).map(p=>Number(p.recursionLevel)||0));}
  function recursionCardCount(){return recursionLayout()?.positions?.length||RECURSION_CARD_COUNT;}
  function recursionPositionAt(index) {
    const snap=currentSnapshot() || {};
    return snap.rowActiveLayout?.positions?.[index] || recursionLayout()?.positions?.[index] || null;
  }
  function recursionLevelForIndex(index) {
    return Number(recursionPositionAt(index)?.recursionLevel) || 0;
  }
  function recursionElementForIndex(index) {
    return String(recursionPositionAt(index)?.recursionElement || '');
  }
  function recursionIndicesForLevel(level) {
    const layout=recursionLayout();
    if (!layout?.positions?.length) return [];
    return layout.positions
      .map((item,index)=>({item,index}))
      .filter(entry=>Number(entry.item?.recursionLevel)===Number(level))
      .sort((a,b)=>(Number(a.item?.drawOrder)||0)-(Number(b.item?.drawOrder)||0))
      .map(entry=>entry.index);
  }
  function recursionTriadIndices(level) {
    return recursionIndicesForLevel(level).filter(index=>recursionElementForIndex(index)!=='earth');
  }
  function recursionEarthIndex() {
    const layout=recursionLayout();
    return layout?.positions?.findIndex?.(item=>item?.recursionElement==='earth') ?? -1;
  }
  function ensureRecursionSession() {
    if (!recursionActive()) { recursionSession=null; recursionPortalLevel=0; return null; }
    if (!recursionSession) {
      let deepest=1;
      for (let level=1;level<=recursionDepthCount();level++) {
        if (recursionIndicesForLevel(level).some(index=>!!cardAt(index))) deepest=level;
      }
      recursionSession={level:deepest,maxLevel:deepest,complete:recursionEarthIndex()>=0 && !!cardAt(recursionEarthIndex())};
    }
    recursionSession.level=clamp(recursionSession.level,1,recursionDepthCount());
    recursionSession.maxLevel=clamp(Math.max(recursionSession.maxLevel||1,recursionSession.level),1,recursionDepthCount());
    recursionSession.complete=recursionEarthIndex()>=0 && !!cardAt(recursionEarthIndex());
    return recursionSession;
  }
  function recursionTriadComplete(level) {
    const triad=recursionTriadIndices(level);
    return triad.length===3 && triad.every(index=>!!cardAt(index));
  }
  function recursionLevelComplete(level) {
    const indices=recursionIndicesForLevel(level);
    return !!indices.length && indices.every(index=>!!cardAt(index));
  }
  function recursionNextCardIndex(level) {
    return recursionIndicesForLevel(level).find(index=>!cardAt(index)) ?? null;
  }
  function recursionGlyphForIndex(index) {
    const item=recursionPositionAt(index);
    return String(item?.recursionGlyph || ({mem:'מ',aleph:'א',shin:'ש',earth:'🜃'}[item?.recursionElement]||''));
  }
  function recursionNameForIndex(index) {
    return ({mem:'Mem',aleph:'Aleph',shin:'Shin',earth:'Earth'}[recursionElementForIndex(index)] || positionLabel(index));
  }
  function recursionLevelLabel(level) { return 'Level '+Number(level); }
  function setRecursionLevel(level,{fit=true}={}) {
    const session=ensureRecursionSession();
    const next=clamp(level,1,session?.maxLevel||1);
    if (!session || next>session.maxLevel) return false;
    session.level=next;
    recursionPortalLevel=0;
    installRecursionBoard(panel());
    if (fit) setTimeout(zoomExtents,0);
    return true;
  }
  function recursionDepthMarkup(session,compact=false) {
    if (!session) return '';
    const depthCount=recursionDepthCount();
    const buttons=Array.from({length:depthCount},(_,index)=>{
      const level=index+1;
      const opened=level<=session.maxLevel;
      const current=level===session.level;
      const body=depthCount===7?RECURSION_VEILVA_BODIES[index]:null;
      const name='Level '+level+(body?' · '+body.charAt(0).toUpperCase()+body.slice(1):'');
      const glyph=body?'<svg class="relphi-veilva-glyph" data-relphi-veilva-glyph="'+body+'" viewBox="-14 -14 28 28" aria-hidden="true"></svg>':String(level);
      return '<button type="button" data-recursion-depth="'+level+'" '+(opened?'':'disabled ')+'class="'+(current?'is-current ':'')+(opened?'is-opened':'is-future')+'" aria-label="'+name+'" title="'+name+'">'+glyph+'</button>';
    }).join('');
    return '<span class="relphi-recursion-depth-line" aria-hidden="true"></span>'+buttons+
      (session.complete?'<strong class="relphi-recursion-complete-mark">'+recursionCardCount()+' / '+recursionCardCount()+' · complete</strong>':'');
  }
  function hydrateBoardGlyphs(root,attempt=0) {
    if (!root?.querySelectorAll || !root.isConnected) return;
    const registry=window.RelphiGlyphRegistry;
    const component=window.RelphiGlyphComponent;
    if (!registry || !component?.draw || (root.querySelector('[data-building-house]')&&!window.RelphiHouseMedallion?.create)) {
      if (attempt<40) setTimeout(()=>hydrateBoardGlyphs(root,attempt+1),50);
      return;
    }
    root.querySelectorAll('[data-building-house]').forEach(host=>{
      if(host.childElementCount)return;
      const marker=window.RelphiHouseMedallion?.create?.(Number(host.dataset.buildingHouse));
      if(marker)host.appendChild(marker);
    });
    root.querySelectorAll('[data-relphi-veilva-glyph],[data-building-glyph]').forEach(host=>{
      if (host.dataset.relphiCanonicalGlyph==='true') return;
      const identity=String(host.dataset.relphiVeilvaGlyph||host.dataset.buildingGlyph||'');
      const entry=registry.get?.(identity) || registry.resolve?.(identity);
      if (!entry) return;
      host.replaceChildren();
      host.dataset.relphiCanonicalGlyph='true';
      Promise.resolve(component.draw(host,entry.id,{radius:host.hasAttribute('data-building-glyph')?15:10.5,padding:.75,color:'currentColor'})).catch(()=>{
        delete host.dataset.relphiCanonicalGlyph;
      });
    });
  }
  function installRecursionBoard(root=panel()) {
    if (!root) return;
    const workspace=root.querySelector('.card-row-workspace');
    const board=root.querySelector('.card-row-board');
    const session=ensureRecursionSession();
    root.classList.toggle('relphi-recursion-reading',!!session);
    const nextIndex=session ? recursionNextCardIndex(session.level) : null;
    root.querySelectorAll('.card-row-board>.card-row-item[data-row-index]').forEach(item=>{
      const index=Number(item.dataset.rowIndex);
      const level=session ? recursionLevelForIndex(index) : 0;
      const element=session ? recursionElementForIndex(index) : '';
      const drawn=!!cardAt(index);
      const activeLevel=!!session && level===session.level;
      if (level) item.dataset.relphiRecursionLevel=String(level); else delete item.dataset.relphiRecursionLevel;
      if (element) item.dataset.relphiRecursionElement=element; else delete item.dataset.relphiRecursionElement;
      item.classList.toggle('is-recursion-level-active',activeLevel);
      item.classList.toggle('is-recursion-drawn',activeLevel && drawn);
      item.classList.toggle('is-recursion-current-position',activeLevel && !drawn && index===nextIndex);
      item.classList.toggle('is-recursion-waiting',activeLevel && !drawn && index!==nextIndex);
    });
    if (!workspace || !board) return;
    let depth=workspace.querySelector('.relphi-recursion-board-depth');
    let logo=board.querySelector(':scope > .relphi-recursion-logo-underlay');
    let states=board.querySelector(':scope > .relphi-recursion-circle-states');
    let portal=board.querySelector(':scope > .relphi-recursion-board-portal');
    if (!session) {
      depth?.remove(); logo?.remove(); states?.remove(); portal?.remove();
      syncRecursionZoomFloor(root);
      return;
    }
    if (!logo) {
      logo=document.createElement('img');
      logo.className='relphi-recursion-logo-underlay';
      logo.src='assets/relphi-logo-tight.svg';
      logo.alt='';
      logo.setAttribute('aria-hidden','true');
      board.prepend(logo);
    }
    if (!states) {
      states=document.createElement('div');
      states.className='relphi-recursion-circle-states';
      states.setAttribute('aria-hidden','true');
      states.innerHTML=RECURSION_TRIAD.map(item=>'<span class="relphi-recursion-state-circle" data-recursion-circle="'+item.key+'"></span>').join('');
      board.appendChild(states);
    }
    RECURSION_TRIAD.forEach(item=>{
      const circle=states.querySelector('[data-recursion-circle="'+item.key+'"]');
      const index=recursionTriadIndices(session.level).find(candidate=>recursionElementForIndex(candidate)===item.key);
      const drawn=Number.isInteger(index) && !!cardAt(index);
      const current=Number.isInteger(index) && index===nextIndex && !drawn;
      circle?.classList.toggle('is-current',current);
      circle?.classList.toggle('is-drawn',drawn);
      circle?.classList.toggle('is-waiting',!current && !drawn);
    });
    if (!depth) {
      depth=document.createElement('nav');
      depth.className='relphi-recursion-board-depth relphi-veilva';
      depth.setAttribute('aria-label','Veilva · recursion depth');
      workspace.appendChild(depth);
    }
    depth.style.setProperty('--relphi-recursion-depth-count',String(recursionDepthCount()));
    depth.innerHTML=recursionDepthMarkup(session,true);
    hydrateBoardGlyphs(depth);
    depth.querySelectorAll('[data-recursion-depth]').forEach(button=>button.addEventListener('click',()=>{
      setRecursionLevel(Number(button.dataset.recursionDepth));
    }));
    if (session.level<recursionDepthCount()) {
      if (!portal) {
        portal=document.createElement('button');
        portal.type='button';
        portal.className='relphi-recursion-board-portal';
        board.appendChild(portal);
      }
      const ready=recursionTriadComplete(session.level);
      portal.disabled=!ready;
      portal.classList.toggle('is-ready',ready);
      portal.classList.toggle('is-locked',!ready);
      portal.dataset.recursionPortal=String(session.level);
      portal.innerHTML='<span class="relphi-recursion-earth-glyph" aria-hidden="true">🜃</span><strong>Earth</strong><small>'+(ready?'Enter Level '+(session.level+1):'Mem · Aleph · Shin first')+'</small>';
      portal.onclick=()=>{
        if (!ready) return;
        const last=recursionTriadIndices(session.level).slice(-1)[0];
        if (Number.isInteger(last) && cardAt(last)) {
          openFocus(last);
          setTimeout(()=>openRecursionPortal(session.level),0);
        }
      };
    } else {
      const earthIndex=recursionEarthIndex();
      const earthItem=Number.isInteger(earthIndex) && earthIndex>=0 ? root.querySelector('.card-row-board>.card-row-item[data-row-index="'+earthIndex+'"]') : null;
      const earthDrawn=Number.isInteger(earthIndex) && earthIndex>=0 && !!cardAt(earthIndex);
      const ready=recursionTriadComplete(recursionDepthCount()) && !earthDrawn;
      earthItem?.classList.toggle('is-recursion-earth-ready',!!ready);
      if (earthDrawn) {
        portal?.remove();
      } else {
        if (!portal) {
          portal=document.createElement('button');
          portal.type='button';
          portal.className='relphi-recursion-board-portal';
          board.appendChild(portal);
        }
        portal.disabled=!ready;
        portal.classList.toggle('is-ready',ready);
        portal.classList.toggle('is-locked',!ready);
        portal.dataset.recursionPortal=String(recursionDepthCount());
        portal.innerHTML='<span class="relphi-recursion-earth-glyph" aria-hidden="true">🜃</span><strong>Earth</strong><small>'+(ready?'Draw card '+recursionCardCount():'Mem · Aleph · Shin first')+'</small>';
        portal.onclick=()=>{
          if (ready && Number.isInteger(earthIndex) && earthIndex>=0) openAttune(earthIndex);
        };
      }
    }
    if (workspace.dataset.relphiRecursionZoomFloorBound!=='true') {
      workspace.dataset.relphiRecursionZoomFloorBound='true';
      let lastRecursionViewportWidth=Math.round(window.innerWidth||document.documentElement.clientWidth||0);
      window.addEventListener('resize',()=>{
        const nextWidth=Math.round(window.innerWidth||document.documentElement.clientWidth||0);
        const widthChanged=Math.abs(nextWidth-lastRecursionViewportWidth)>2;
        lastRecursionViewportWidth=nextWidth;
        if(widthChanged)requestAnimationFrame(()=>syncRecursionZoomFloor(panel()));
      });
    }
    requestAnimationFrame(()=>syncRecursionZoomFloor(root));
  }
  function renderRecursionDepth(reader) {
    const session=ensureRecursionSession();
    const nav=reader?.querySelector('.relphi-recursion-depth');
    if (!nav || !session) return;
    nav.hidden=false;
    nav.innerHTML=recursionDepthMarkup(session,false);
    hydrateBoardGlyphs(nav);
    nav.querySelectorAll('[data-recursion-depth]').forEach(button=>button.addEventListener('click',()=>{
      const level=Number(button.dataset.recursionDepth);
      if (!setRecursionLevel(level)) return;
      const drawn=recursionIndicesForLevel(level).filter(index=>!!cardAt(index));
      if (drawn.length) navigateFocusTo(drawn[0]);
      else openAttune(recursionIndicesForLevel(level)[0]);
    }));
  }
  function renderRecursionFocusStrip(reader,index) {
    const session=ensureRecursionSession();
    const strip=reader?.querySelector('.relphi-focus-strip');
    if (!session || !strip) return;
    const level=recursionLevelForIndex(index) || recursionPortalLevel || session.level;
    if (level<=session.maxLevel) session.level=level;
    reader.classList.add('is-recursion-reading');
    // The recursive board already is the four-part map. Focus should be the
    // card-reading surface, not a second miniature copy of that same diagram.
    strip.replaceChildren();
    renderRecursionDepth(reader);
    installRecursionBoard(panel());
  }
  function openRecursionPortal(level) {
    const session=ensureRecursionSession();
    const reader=document.querySelector('.relphi-focus-reader');
    if (!session || !reader || level>=recursionDepthCount() || !recursionTriadComplete(level)) return false;
    session.level=level;
    recursionPortalLevel=level;
    focusIndex=-1;
    reader.classList.add('is-recursion-reading','is-recursion-portal');
    reader.removeAttribute('data-focus-index');
    reader.setAttribute('aria-label','Level '+level+' · Earth');
    const position=reader.querySelector('.relphi-focus-position');
    const reversedBadge=reader.querySelector('.relphi-focus-reversed-badge');
    if (position) position.textContent='Level '+level+' · Earth';
    if (reversedBadge) reversedBadge.hidden=true;
    const portal=reader.querySelector('.relphi-recursion-portal-focus');
    if (portal) {
      portal.hidden=false;
      portal.innerHTML='<span class="relphi-recursion-portal-ring" aria-hidden="true"><span>🜃</span></span><span class="eyebrow">Level '+level+' · Earth</span><h2>Descend</h2><p>Earth does not answer beside Mem, Aleph, and Shin. It opens the same threefold form one octave deeper.</p><button type="button" class="primary" data-recursion-descend>Enter Level '+(level+1)+'</button>';
      portal.querySelector('[data-recursion-descend]')?.addEventListener('click',()=>descendRecursion(level));
    }
    renderRecursionFocusStrip(reader,-1);
    const next=reader.querySelector('.relphi-focus-next');
    if (next) next.disabled=true;
    return true;
  }
  function descendRecursion(level) {
    const session=ensureRecursionSession();
    if (!session || level>=recursionDepthCount() || !recursionTriadComplete(level)) return false;
    const nextLevel=level+1;
    session.maxLevel=Math.max(session.maxLevel,nextLevel);
    session.level=nextLevel;
    recursionPortalLevel=0;
    installRecursionBoard(panel());
    setTimeout(zoomExtents,0);
    const first=recursionIndicesForLevel(nextLevel)[0];
    if (Number.isInteger(first)) openAttune(first);
    return true;
  }
  function navigateRecursionFocusBy(delta) {
    const session=ensureRecursionSession();
    if (!session) return false;
    if (recursionPortalLevel) {
      if (delta<0) {
        const last=recursionTriadIndices(recursionPortalLevel).slice(-1)[0];
        if (Number.isInteger(last)) openFocus(last);
      }
      return true;
    }
    const level=recursionLevelForIndex(focusIndex) || session.level;
    const order=recursionIndicesForLevel(level);
    const current=order.indexOf(focusIndex);
    if (current<0) return true;
    if (delta<0) {
      if (current>0) navigateFocusTo(order[current-1]);
      else if (level>1 && level<=session.maxLevel) {
        session.level=level-1;
        const previous=recursionIndicesForLevel(level-1);
        const target=previous.filter(index=>!!cardAt(index)).slice(-1)[0];
        if (Number.isInteger(target)) openFocus(target);
      }
      return true;
    }
    if (current<order.length-1) {
      navigateFocusTo(order[current+1]);
      return true;
    }
    if (level<recursionDepthCount()) openRecursionPortal(level);
    return true;
  }

  function surfaceGuidance() {
    return 'Attune to each referent before revealing its card. Draw randomly from the assigned pack or search for the physical card you drew. After the initial exploration, new questions are created from what surfaced.';
  }
  function cardDataAt(index) {
    const id=String(cardAt(index)?.dataset?.rowCard || '');
    return (Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[]).find(card=>card?.card_id===id) || null;
  }
  function lockFocusViewport() {
    if (focusViewportLock) return;
    const body=document.body;
    const scrollX=window.scrollX || window.pageXOffset || 0;
    const scrollY=window.scrollY || window.pageYOffset || 0;
    focusViewportLock={
      scrollX,scrollY,
      position:body.style.position,
      top:body.style.top,
      left:body.style.left,
      right:body.style.right,
      width:body.style.width
    };
    body.style.position='fixed';
    body.style.top=(-scrollY)+'px';
    body.style.left=(-scrollX)+'px';
    body.style.right='0';
    body.style.width='100%';
  }
  function unlockFocusViewport() {
    const lock=focusViewportLock;
    const body=document.body;
    if (!lock) return;
    body.style.position=lock.position;
    body.style.top=lock.top;
    body.style.left=lock.left;
    body.style.right=lock.right;
    body.style.width=lock.width;
    focusViewportLock=null;
    window.scrollTo(lock.scrollX,lock.scrollY);
  }

  function lockAttuneViewport() {
    if (attuneViewportLock) return;
    const body=document.body;
    const scrollX=window.scrollX || window.pageXOffset || 0;
    const scrollY=window.scrollY || window.pageYOffset || 0;
    attuneViewportLock={
      scrollX,scrollY,
      position:body.style.position,
      top:body.style.top,
      left:body.style.left,
      right:body.style.right,
      width:body.style.width
    };
    body.style.position='fixed';
    body.style.top=(-scrollY)+'px';
    body.style.left=(-scrollX)+'px';
    body.style.right='0';
    body.style.width='100%';
    body.classList.add('relphi-attune-open');
  }
  function unlockAttuneViewport() {
    const lock=attuneViewportLock;
    const body=document.body;
    body.classList.remove('relphi-attune-open');
    if (!lock) return;
    body.style.position=lock.position;
    body.style.top=lock.top;
    body.style.left=lock.left;
    body.style.right=lock.right;
    body.style.width=lock.width;
    attuneViewportLock=null;
    window.scrollTo(lock.scrollX,lock.scrollY);
  }
  function closeAttune() {
    document.querySelector('.relphi-attune-reader')?.remove();
    unlockAttuneViewport();
    attuneIndex=-1;
    syncCardConsultation();
  }
  function setRecordedCardOrientation(index,reversed) {
    const bridge=optionsBridge();
    const snap=bridge?.capture?.();
    if(!bridge||!snap||!Number.isInteger(index)||index<0)return false;
    snap.rowCardReversals={...(snap.rowCardReversals||{}),[index]:!!reversed};
    bridge.restore(snap);
    return true;
  }

  function sacredCardSourceAt(index,snap=currentSnapshot()||{}) {
    const meta=snap.rowPositionMeta?.[index] || snap.rowActiveLayout?.positions?.[index] || {};
    const source=surfaceReadingSession?.cardSource || meta.cardSource || 'digital';
    return source==='physical'?'physical':'digital';
  }

  function syncManualPreview(reader){
    const preview=reader.querySelector('[data-manual-preview]'),confirm=reader.querySelector('[data-attune-confirm]');
    const selected=reader.querySelector('[data-attune-card].is-selected img');
    const ready=!!(selected&&reader.dataset.attuneOrientation);
    if(preview){preview.hidden=!ready;if(ready){preview.src=selected.src;preview.style.transform=reader.dataset.attuneOrientation==='reversed'?'rotate(180deg)':'';}}
    if(confirm)confirm.disabled=!ready;
  }
  function renderAttuneSearch(reader, query) {
    const results=reader.querySelector('.relphi-attune-search-results');
    const confirm=reader.querySelector('[data-attune-confirm]');
    if (!results) return;
    reader.dataset.attuneSelectedCard='';
    if(confirm){confirm.disabled=true;confirm.textContent='Confirm';}syncManualPreview(reader);
    const q=String(query||'').trim();
    if (!q) {
      results.innerHTML='<p>Start typing the card you drew. Matches from the current sub-pack will appear here.</p>';
      return;
    }
    const scope=String(reader.dataset.attuneScope || 'full');
    const matches=ledgerBridge()?.searchCards?.(q,24,scope) || [];
    results.innerHTML=matches.length ? matches.map(card=>'<button type="button" data-attune-card="'+escapeHtml(card.card_id)+'"><img src="'+escapeHtml(card.image||'')+'" alt=""><span>'+escapeHtml(card.title||card.card_id)+'</span></button>').join('') : '<p>No matching cards in the current sub-pack.</p>';
    results.querySelectorAll('[data-attune-card]').forEach(button=>button.addEventListener('click',()=>{
      results.querySelectorAll('[data-attune-card]').forEach(item=>item.classList.toggle('is-selected',item===button));
      reader.dataset.attuneSelectedCard=button.dataset.attuneCard||'';
      syncManualPreview(reader);
    }));
  }

  function revealReaderQuestion(reader,selector){
    if(!reader)return;
    const shell=reader.querySelector('.relphi-attune-shell,.relphi-focus-shell');
    // Return to the beginning of the question without scrolling the page behind it.
    const show=()=>{
      if(!reader.isConnected)return;
      if(shell) shell.scrollTop=0;
      const main=reader.querySelector('.relphi-focus-main,.relphi-options-body');
      if(main) main.scrollTop=0;
      const target=reader.querySelector(selector);
      if(target){
        let parent=target.parentElement;
        while(parent&&parent!==reader){
          if(parent.scrollTop>0)parent.scrollTop=0;
          parent=parent.parentElement;
        }
      }
    };
    show();
    requestAnimationFrame(show);
  }
  function openAttune(index,freeManual=false,selection='preferred') {
    const root=panel();
    const item=focusItem(index,root);
    if (!canDraw() || !root || activeDraw || (!freeManual&&(!(surfaceReadingSession || recursionActive() || craftedReadingActive()) || !isEmptyItem(item)))) return false;
    const polarity=polarityRound(index);
    if(polarity&&nextUndrawnNativeIndex(root)!==index)return false;
    dismissReadingRecord(root);
    closeFocus({acknowledge:true});
    closeAttune();
    attuneIndex=index;
    const snap=currentSnapshot() || {};
    const meta=snap.rowPositionMeta?.[index] || snap.rowActiveLayout?.positions?.[index] || {};
    const scope=String(meta.drawScope || snap.rowDrawScope || 'full');
    const keywordTags=scope==='tags'&&Array.isArray(meta.keywordTags)?meta.keywordTags.filter(Boolean):[];
    const keywordMode=meta.keywordMatchMode==='all'?'all':'any';
    const cardSource=freeManual?'physical':String(meta.cardSource||'digital')==='physical'?'physical':'digital';
    const cardCount=Math.max(1,Number(meta.cardCount)||1),linkTo=String(meta.linkTo??'');
    const questionCardCount=Math.max(1,Number(meta.questionCardCount)||cardCount);
    const questionCardIndex=Math.max(0,Number(meta.questionCardIndex)||0);
    const linkedIndex=linkTo!==''?Number(linkTo):null,linkedCard=Number.isInteger(linkedIndex)?cardAt(linkedIndex,root):null;
    if(linkedCard?.dataset.rowFaceDown==='true'){closeAttune();showBoardToast('Turn over the original linked card first.',{title:'Shared card'});return false;}

    // Digital drawInto applies question-specific settings at its transaction
    // boundary. Manual lookup needs the keyword scope before searching.
    if(scope==='tags'&&cardSource==='physical'){
      const live=optionsBridge()?.capture?.();
      if(live){
        live.rowSelectedTags=keywordTags.slice();
        live.rowTagMatchMode=keywordMode;
        optionsBridge()?.restore?.(live);
      }
    }

    const reader=document.createElement('section');
    const onFelt=cardSource==='digital';
    const workspace=onFelt?root.querySelector('.card-row-workspace'):null;
    if(onFelt&&!workspace){closeAttune();return false;}
    reader.className='relphi-attune-reader'+(onFelt?' relphi-felt-prompt':'');
    reader.dataset.attuneScope=scope;
    reader.dataset.attuneCardSource=cardSource;
    reader.dataset.attuneSelectedCard='';
    reader.dataset.attuneOrientation=cardSource==='physical'?'':'upright';
    reader.setAttribute('role','dialog');
    if(!onFelt)reader.setAttribute('aria-modal','true');
    reader.setAttribute('aria-label','Attune to the Referent');
    const scopeLabel=SURFACE_PACK_LABELS[Object.keys(SURFACE_PACK_BY_KIND).find(key=>SURFACE_PACK_BY_KIND[key]===scope)] || (scope==='full'?'Full Pack':scope || 'Full Pack');
    const packLine='Assigned pack · '+escapeHtml(scopeLabel)+(keywordTags.length?' · '+escapeHtml(keywordTags.join(keywordMode==='all'?' + ':' / ')):'')+(questionCardCount>1?' · Card '+(questionCardIndex+1)+' of '+questionCardCount:'')+(linkedCard?' · shares Question '+(linkedIndex+1)+' card':'');

    let actionMarkup='';
    let searchMarkup='';
    if(linkedCard){
      actionMarkup='<div class="'+(onFelt?'relphi-fan-footer':'relphi-attune-actions relphi-attune-actions--single')+'"><button type="button" class="primary" data-attune-shared>Continue with the shared card</button>'+(onFelt?'<button type="button" class="relphi-attune-close">Cancel</button>':'')+'</div>';
    }else if(cardSource==='physical'){
      const orientationMarkup='<fieldset class="relphi-attune-orientation"><legend>Orientation</legend><label><input type="radio" name="relphiPhysicalOrientation" value="upright"> Upright</label><label><input type="radio" name="relphiPhysicalOrientation" value="reversed"> Reversed</label></fieldset>';
      searchMarkup='<section class="relphi-attune-search relphi-attune-search--physical">'+
        '<label>Enter the Card You Drew<input type="search" autocomplete="off" placeholder="Type the card you drew"></label>'+
        '<div class="relphi-attune-search-results"><p>Start typing the physical card you drew. Matches from the current sub-pack will appear here.</p></div>'+
        orientationMarkup+'<img data-manual-preview hidden alt="Selected card preview" style="width:110px;height:auto;justify-self:center">'+
        '</section>';
      actionMarkup='<div class="relphi-attune-actions relphi-attune-actions--single"><button type="button" class="primary" data-attune-confirm disabled>Confirm</button></div>';
    }else{
      actionMarkup='<div class="relphi-fan-footer"><button type="button" class="primary" data-attune-random>Draw Card</button><button type="button" class="relphi-attune-close">Cancel</button></div>';
    }

    reader.innerHTML='<div class="relphi-attune-shell">'+(onFelt?'':'<button type="button" class="relphi-attune-close" aria-label="Close">×</button>')+'<span class="eyebrow">Attune to the Referent</span><h2>'+escapeHtml(freeManual?'Record the card you drew':positionLabel(index,root))+'</h2>'+(polarity?'<p class="relphi-attune-pack" data-polarity-round="'+(polarity.round+1)+'">'+escapeHtml(polarityHeading(polarity))+' · '+escapeHtml(polarity.pair.map(i=>positionLabel(i,root)).join(' ↔ '))+'</p>':'')+'<p class="relphi-attune-pack">'+packLine+'</p><p class="relphi-attune-note">Stay with the referent on its own first. Notice what it already means to you before you reveal a card.</p>'+actionMarkup+searchMarkup+'</div>';

    reader.querySelector('.relphi-attune-close')?.addEventListener('click',closeAttune);

    reader.querySelector('[data-attune-shared]')?.addEventListener('click',()=>{
      const target=attuneIndex;
      const cardId=linkedCard?.dataset?.rowCard || linkedCard?.dataset?.cardId || linkedCard?.getAttribute?.('data-row-card');
      const sourceScope=String((snap.rowPositionMeta?.[linkedIndex]||{}).drawScope||scope);
      const linkedReversed=!!snap.rowCardReversals?.[linkedIndex];
      closeAttune();
      if(cardId)ledgerBridge()?.addCardToBoard?.(cardId,sourceScope);
      const drawnIndex=currentCardCount(panel())-1;
      if(target!==drawnIndex&&drawnIndex>=0)prefabBridge()?.swapPositionSlots?.(drawnIndex,target);
      setRecordedCardOrientation(target,linkedReversed);
      completeReadingDraw(target);
      setTimeout(()=>enhance(panel()),0);
    });

    reader.querySelector('[data-attune-random]')?.addEventListener('click',()=>{
      const target=attuneIndex;
      closeAttune();
      drawInto(focusItem(target,panel()),target,selection);
    });
    reader.querySelector('[data-attune-confirm]')?.addEventListener('click',()=>{
      const target=attuneIndex;
      const cardId=reader.dataset.attuneSelectedCard||'';
      if(!cardId||!reader.dataset.attuneOrientation||!Number.isInteger(target)||target<0)return;
      const root=panel(),drawnIndex=currentCardCount(root);
      const selectedScope=String(reader.dataset.attuneScope||'full');
      if(!ledgerBridge()?.addCardToBoard?.(cardId,selectedScope))return;
      if(target!==drawnIndex)prefabBridge()?.swapPositionSlots?.(drawnIndex,target);
      setRecordedCardOrientation(target,reader.dataset.attuneOrientation==='reversed');
      closeAttune();
      completeReadingDraw(target);
      setTimeout(()=>enhance(panel()),0);
    });

    reader.querySelectorAll('input[name="relphiPhysicalOrientation"]').forEach(input=>input.addEventListener('change',()=>{
      if(input.checked){reader.dataset.attuneOrientation=input.value==='reversed'?'reversed':'upright';syncManualPreview(reader);}
    }));
    reader.querySelector('.relphi-attune-search input[type="search"]')?.addEventListener('input',event=>renderAttuneSearch(reader,event.target.value));

    if(onFelt){root.querySelector('.relphi-board-toast')?.remove();workspace.append(reader);reader.querySelector('[data-attune-random],[data-attune-shared]')?.focus({preventScroll:true});}
    else{document.body.appendChild(reader);lockAttuneViewport();}
    syncCardConsultation();
    revealReaderQuestion(reader,'.relphi-attune-shell h2');
    return true;
  }

  function expandSurfaceEntries(entries, baseIndex) {
    const prepared=entries.map((entry,index)=>{
      const linkToLocal=entry.linkTo===''||entry.linkTo==null?'':Number(entry.linkTo);
      return {
        ...entry,
        text:String(entry.text||'').trim(),
        pack:String(entry.pack||'full'),
        cardCount:Number.isInteger(linkToLocal)?1:Math.max(1,Math.min(12,Number(entry.cardCount)||1)),
        localIndex:index,
        linkToLocal
      };
    }).filter(entry=>entry.text);
    const starts=[];
    let cursor=baseIndex;
    prepared.forEach(entry=>{starts[entry.localIndex]=cursor;cursor+=entry.cardCount;});
    const expanded=[];
    prepared.forEach(entry=>{
      const linkedStart=Number.isInteger(entry.linkToLocal)?starts[entry.linkToLocal]:null;
      for(let cardOffset=0;cardOffset<entry.cardCount;cardOffset++){
        expanded.push({
          ...entry,
          text:entry.cardCount>1 ? entry.text+' · Card '+(cardOffset+1)+' of '+entry.cardCount : entry.text,
          questionText:entry.text,
          questionCardIndex:cardOffset,
          questionCardCount:entry.cardCount,
          linkTo:Number.isInteger(linkedStart)?String(linkedStart):''
        });
      }
    });
    return expanded;
  }

  function appendSurfaceFollowups(entries, root=panel()) {
    const bridge=optionsBridge();
    if (!bridge || !root || !entries.length) return false;
    const snap=bridge.capture();
    const originalLabels=Array.isArray(snap.shortListPositionLabels)?snap.shortListPositionLabels.slice():[];
    const originalMeta=Array.isArray(snap.rowPositionMeta)?snap.rowPositionMeta.map(item=>clone(item)||{}):[];
    const originalPacks=originalLabels.map((_,index)=>String(originalMeta[index]?.drawScope || snap.rowActiveLayout?.positions?.[index]?.drawScope || ''));
    const expanded=expandSurfaceEntries(entries,originalLabels.length);
    const room=Math.max(0,MAX_POSITIONS-originalLabels.length);
    const appended=expanded.slice(0,room);
    if(!appended.length)return false;
    const labels=originalLabels.concat(appended.map(item=>item.text));
    const packs=originalPacks.concat(appended.map(item=>item.pack||'full'));
    const positions=genericPositions(labels);
    positions.forEach((item,index)=>{item.drawScope=packs[index]||'';});
    snap.shortListPositionLabels=labels;
    snap.shortListPositionCardIds=Array.from({length:labels.length},(_,index)=>String(snap.shortListPositionCardIds?.[index]||''));
    snap.rowEnvelopeLayout={};
    snap.rowCardTransforms={};
    snap.rowPositionMeta=positions.map((item,index)=>{
      snap.rowEnvelopeLayout[index]={x:item.transform.x*CANVAS_W,y:item.transform.y*CANVAS_H};
      snap.rowCardTransforms[index]={scale:item.transform.scale,rotation:item.transform.rotation||0,zIndex:item.transform.zIndex||1};
      const prior=originalMeta[index];
      if(prior)return {...prior,id:item.id,drawScope:packs[index]||prior.drawScope||'',openTransform:null};
      const derived=appended[index-originalLabels.length]||{};
      return {
        id:item.id,
        role:index<surfaceReadingSession.initialCount?'surface-initial':'surface-followup',
        covers:'',
        crosses:'',
        drawScope:packs[index]||'full',
        openTransform:null,
        sourceKind:String(derived.sourceKind||''),
        derivedFromPack:String(derived.derivedFromPack||''),
        derivedFromIndex:Number.isInteger(derived.derivedFromIndex)?derived.derivedFromIndex:null,
        derivedFromCard:String(derived.derivedFromCard||''),
        derivedFromReversed:!!derived.derivedFromReversed,
        questionText:String(derived.questionText||derived.text||''),
        cardCount:Math.max(1,Number(derived.questionCardCount)||1),
        cardIndex:Math.max(0,Number(derived.questionCardIndex)||0),
        linkTo:String(derived.linkTo??''),
        keywordTags:Array.isArray(derived.keywordTags)?derived.keywordTags.slice():[],
        keywordMatchMode:derived.keywordMatchMode==='all'?'all':'any',
        cardSource:String(surfaceReadingSession?.cardSource||derived.cardSource||'digital')==='physical'?'physical':'digital',
        allowReversals:derived.reversals!==false,
        allowRepeats:!!derived.repeats
      };
    });
    snap.rowActiveLayout={version:1,id:'see-what-surfaces-active',name:'See What Surfaces',cardCount:labels.length,source:'custom',editable:false,positions:positions.map((item,index)=>({...item,drawOrder:index+1})),rules:{allowReversals:snap.rowAllowReversals!==false,allowRepeats:!!snap.rowAllowRepeats,drawScope:snap.rowDrawScope||'full'}};
    snap.rowLayoutLocked=true;
    bridge.restore(snap);
    return appended.length;
  }

  function closeSurfaceQuestionComposer({complete=false}={}) {
    document.querySelector('.relphi-surface-question-composer')?.remove();
    if(surfaceReadingSession){surfaceReadingSession.composerOpen=false;surfaceReadingSession.followupDecisionPending=false;}
    if(complete)setTimeout(()=>revealCompletedSurfaceBoard(panel()),0);
  }

  function surfaceKeywordMarkup(row,index) {
    if(String(row.pack||'full')!=='tags')return '';
    const tags=Array.isArray(row.keywordTags)?row.keywordTags:[];
    const mode=row.keywordMatchMode==='all'?'all':'any';
    const query=String(row.keywordQuery||'');
    const matches=query ? (window.RELPHI_KEYWORD_SUBPACK_CONTEXT?.matches?.(query)||[]) : [];
    const selected=tags.length
      ? '<div class="relphi-surface-keyword-selected">'+tags.map(tag=>'<button type="button" data-surface-tag-remove="'+escapeHtml(tag)+'">'+escapeHtml(tag)+' ×</button>').join('')+'</div>'
      : '';
    const matchesMarkup=matches.length
      ? matches.map(tag=>'<label><input type="checkbox" data-surface-tag-choice value="'+escapeHtml(tag)+'" '+(tags.includes(tag)?'checked':'')+'> '+escapeHtml(tag)+'</label>').join('')
      : '<p>'+(query?'No matching tags.':'Type to find matching canonical tags.')+'</p>';
    const count=window.RELPHI_KEYWORD_SUBPACK_CONTEXT?.count?.(tags,mode)||0;
    return '<section class="relphi-surface-keyword-builder" data-surface-keyword-builder="'+index+'">'+
      '<label>Find tags<input type="search" data-surface-tag-query autocomplete="off" placeholder="Type a tag, e.g. prince" value="'+escapeHtml(query)+'"></label>'+
      '<div class="relphi-surface-keyword-mode" role="radiogroup" aria-label="Tag matching">'+
        '<label><input type="radio" name="surfaceTagMode'+index+'" value="any" '+(mode==='any'?'checked':'')+'> Any</label>'+
        '<label><input type="radio" name="surfaceTagMode'+index+'" value="all" '+(mode==='all'?'checked':'')+'> All</label>'+
      '</div>'+
      '<div class="relphi-surface-keyword-matches" data-surface-tag-matches>'+matchesMarkup+'</div>'+
      selected+
      '<p class="relphi-surface-keyword-count" data-surface-tag-count>'+(tags.length?count+' card'+(count===1?'':'s')+' in this sub-pack':'Choose one or more tags.')+'</p>'+
    '</section>';
  }

  function surfaceComposerAdvancedSummary(row) {
    const pack=String(row.pack||'full');
    const packLabel=pack==='tags'
      ? ((row.keywordTags||[]).length ? 'Keywords / Tags · '+(row.keywordTags||[]).join(row.keywordMatchMode==='all'?' + ':' / ') : 'Keywords / Tags')
      : packOptions(pack).match(/selected[^>]*>([^<]+)/)?.[1] || (pack==='full'?'Full Pack':pack);
    const cards=Math.max(1,Math.min(12,Number(row.cardCount)||1));
    const link=row.linkTo===''||row.linkTo==null?'No link':'Shared card';
    return packLabel+' · '+cards+' card'+(cards===1?'':'s')+' · '+link;
  }

  function surfaceComposerRowMarkup(row,index,rows) {
    return '<article class="relphi-surface-composer-row" data-surface-composer-row="'+index+'">'+
      '<div class="relphi-surface-composer-select"><label><input type="checkbox" data-surface-select data-question-select="'+index+'" '+(row.selected!==false?'checked':'')+'> Ask</label></div>'+
      '<div class="relphi-surface-composer-main"><textarea rows="2" data-surface-text '+(row.sourceKind==='authored'&&!row.text?'placeholder="Write your question…" ':'')+'aria-label="Question '+(index+1)+'">'+escapeHtml(row.text||'')+'</textarea>'+
      surfaceKeywordMarkup(row,index)+
      '</div>'+
      '<button type="button" class="relphi-surface-composer-remove" data-surface-remove aria-label="Remove question '+(index+1)+'">×</button>'+
    '</article>';
  }

  function openSurfaceQuestionComposer(entries,{title='Unpack Questions',intro='Choose the questions you want to add to this reading.',completeOnCancel=true}={}) {
    const root=panel(),session=surfaceReadingSession;
    if(!root||!session)return false;
    closeAttune();
    document.querySelector('.relphi-surface-question-composer')?.remove();
    session.composerOpen=true;
    const rows=(entries||[]).map(item=>({
      ...clone(item),selected:item.selected!==false,text:String(item.text||''),pack:String(item.pack||'full'),
      cardCount:Math.max(1,Math.min(12,Number(item.cardCount)||1)),linkTo:item.linkTo??'',
      keywordTags:Array.isArray(item.keywordTags)?item.keywordTags.slice():[],
      keywordMatchMode:item.keywordMatchMode==='all'?'all':'any',
      keywordQuery:String(item.keywordQuery||''),
      reversals:item.reversals!==false,repeats:!!item.repeats
    }));
    if(!rows.length)rows.push({selected:true,text:'',pack:'full',cardCount:1,linkTo:'',keywordTags:[],keywordMatchMode:'any',keywordQuery:'',reversals:true,repeats:false,sourceKind:'authored'});
    let suggestionCursor=0;
    const composer=document.createElement('section');
    composer.className='relphi-surface-question-composer';
    composer.setAttribute('role','dialog');
    composer.setAttribute('aria-modal','true');
    composer.setAttribute('aria-label',title);
    const render=()=>{
      composer.innerHTML='<div class="relphi-surface-composer-shell">'+
        '<button type="button" class="relphi-surface-composer-close" aria-label="Close">×</button>'+
        '<span class="eyebrow">'+escapeHtml(title)+'</span>'+
        '<h2>Choose what to ask next</h2>'+
        '<p class="relphi-surface-composer-intro">'+escapeHtml(intro)+'</p>'+
        '<p class="relphi-surface-composer-status" data-surface-composer-status hidden></p>'+
        questionSettingsBar({pack:'full',reversals:true,repeats:false},{import:true})+'<div class="relphi-surface-composer-rows">'+rows.map((row,index)=>surfaceComposerRowMarkup(row,index,rows)).join('')+'</div>'+
        '<div class="relphi-surface-composer-footer"><button type="button" data-surface-suggest>Suggest another question</button><button type="button" data-surface-add>Add my own question</button><span></span><button type="button" data-surface-done class="primary">Add selected questions</button></div>'+
      '</div>';
      const syncRow=(article,index)=>{
        const row=rows[index];if(!row)return;
        row.selected=!!article.querySelector('[data-surface-select]')?.checked;
        row.text=article.querySelector('[data-surface-text]')?.value||'';
        row.keywordTags=Array.isArray(row.keywordTags)?row.keywordTags:[];
        const keywordMode=article.querySelector('[name="surfaceTagMode'+index+'"]:checked');if(keywordMode)row.keywordMatchMode=keywordMode.value==='all'?'all':'any';
      };
      composer.querySelectorAll('[data-surface-composer-row]').forEach((article,index)=>{
        const row=rows[index];
        ['change','input'].forEach(type=>article.addEventListener(type,()=>syncRow(article,index)));
        const query=article.querySelector('[data-surface-tag-query]');
        const matchesHost=article.querySelector('[data-surface-tag-matches]');
        const bindTagChoices=()=>{
          matchesHost?.querySelectorAll('[data-surface-tag-choice]').forEach(input=>{
            input.onchange=()=>{
              const set=new Set(row.keywordTags||[]);
              input.checked?set.add(input.value):set.delete(input.value);
              row.keywordTags=[...set];
              render();
            };
          });
        };
        const renderMatches=value=>{
          if(!matchesHost)return;
          const matches=window.RELPHI_KEYWORD_SUBPACK_CONTEXT?.matches?.(value)||[];
          matchesHost.innerHTML=matches.length
            ? matches.map(tag=>'<label><input type="checkbox" data-surface-tag-choice value="'+escapeHtml(tag)+'" '+((row.keywordTags||[]).includes(tag)?'checked':'')+'> '+escapeHtml(tag)+'</label>').join('')
            : '<p>'+(value?'No matching tags.':'Type to find matching canonical tags.')+'</p>';
          bindTagChoices();
        };
        bindTagChoices();
        query?.addEventListener('input',event=>{row.keywordQuery=event.target.value;renderMatches(row.keywordQuery);});
        article.querySelectorAll('[name="surfaceTagMode'+index+'"]').forEach(input=>input.addEventListener('change',()=>{
          row.keywordMatchMode=input.value==='all'&&input.checked?'all':'any';
          render();
        }));
        article.querySelectorAll('[data-surface-tag-remove]').forEach(button=>button.addEventListener('click',()=>{
          row.keywordTags=(row.keywordTags||[]).filter(tag=>tag!==button.dataset.surfaceTagRemove);
          render();
        }));
        article.querySelector('[data-surface-remove]')?.addEventListener('click',()=>{syncRow(article,index);rows.splice(index,1);render();});
      });
      bindQuestionSettingsToolbar(composer,{labels:()=>rows.map(row=>row.text),defaults:()=>({pack:'full',cardCount:1,linkTo:'',reversals:true,repeats:false}),read:i=>rows[i],write:(i,patch)=>{Object.assign(rows[i],patch);if(patch.pack&&patch.pack!=='tags'){rows[i].keywordTags=[];rows[i].keywordMatchMode='any';}},onSelection:indexes=>rows.forEach((row,i)=>{row.selected=indexes.includes(i);}),onChange:patch=>{if(patch.pack)render();},importOptions:{capacity:()=>Math.max(0,MAX_POSITIONS-session.initialCount-session.followupCount-rows.length+(rows.length===1&&!rows[0].text.trim()?1:0)),onImport:items=>{
        if(rows.length===1&&!rows[0].text.trim())rows.splice(0,1);
        const offset=rows.length;
        items.forEach(item=>rows.push({text:item.text,selected:true,sourceKind:'authored',...importedQuestionSettings(item,{pack:'full',cardCount:1,linkTo:'',keywordTags:[],keywordMatchMode:'any',keywordQuery:'',reversals:true,repeats:false},offset)}));render();
      }}});
      composer.querySelector('[data-surface-suggest]')?.addEventListener('click',()=>{
        composer.querySelectorAll('[data-surface-composer-row]').forEach((article,index)=>syncRow(article,index));
        const suggestion=nextSurfaceSuggestion(rows,suggestionCursor);
        if(!suggestion)return;
        suggestionCursor=suggestion.nextCursor;
        rows.push({...suggestion.candidate,selected:true,cardCount:Math.max(1,Number(suggestion.candidate.cardCount)||1),linkTo:suggestion.candidate.linkTo??'',keywordTags:Array.isArray(suggestion.candidate.keywordTags)?suggestion.candidate.keywordTags.slice():[],keywordMatchMode:suggestion.candidate.keywordMatchMode==='all'?'all':'any',keywordQuery:'',reversals:suggestion.candidate.reversals!==false,repeats:!!suggestion.candidate.repeats});
        render();
        setTimeout(()=>composer.querySelector('[data-surface-composer-row]:last-child')?.scrollIntoView?.({block:'nearest'}),0);
      });
      composer.querySelector('[data-surface-add]')?.addEventListener('click',()=>{
        composer.querySelectorAll('[data-surface-composer-row]').forEach((article,index)=>syncRow(article,index));
        rows.push({selected:true,text:'',pack:'full',cardCount:1,linkTo:'',keywordTags:[],keywordMatchMode:'any',keywordQuery:'',reversals:true,repeats:false,sourceKind:'authored'});
        render();
        setTimeout(()=>composer.querySelector('[data-surface-composer-row]:last-child [data-surface-text]')?.focus(),0);
      });
      composer.querySelector('[data-surface-done]')?.addEventListener('click',()=>{
        composer.querySelectorAll('[data-surface-composer-row]').forEach((article,index)=>syncRow(article,index));
        const selectedIndices=rows.map((row,index)=>row.selected&&String(row.text||'').trim()?index:null).filter(index=>index!=null);
        const remap=new Map(selectedIndices.map((originalIndex,newIndex)=>[originalIndex,newIndex]));
        const chosen=selectedIndices.map(originalIndex=>{
          const row=clone(rows[originalIndex]);
          const linkedOriginal=row.linkTo===''||row.linkTo==null?null:Number(row.linkTo);
          row.linkTo=Number.isInteger(linkedOriginal)&&remap.has(linkedOriginal)?String(remap.get(linkedOriginal)):'';
          return row;
        });
        if(!chosen.length){closeSurfaceQuestionComposer({complete:completeOnCancel});return;}
        const missingChosenIndex=chosen.findIndex(row=>row.pack==='tags' && !(row.keywordTags||[]).length && (row.linkTo===''||row.linkTo==null));
        if(missingChosenIndex>=0){
          const originalIndex=selectedIndices[missingChosenIndex];
          const target=composer.querySelector('[data-surface-composer-row="'+originalIndex+'"] [data-surface-tag-query]')||composer.querySelector('[data-surface-tag-query]');
          const status=composer.querySelector('[data-surface-composer-status]');
          if(status){status.hidden=false;status.textContent='Choose at least one keyword or tag for every Keywords / Tags question.';}
          target?.focus();
          target?.scrollIntoView?.({block:'center'});
          return;
        }
        const before=(currentSnapshot()?.shortListPositionLabels||[]).length;
        const count=appendSurfaceFollowups(chosen,root);
        if(!count)return;
        session.followupsGenerated=true;
        session.followupCount=Math.max(0,before-session.initialCount)+count;
        session.completionShown=false;
        session.conclusionOffered=false;
        session.followupDecisionPending=false;
        session.composerOpen=false;

        optionsSession=null;
        composer.remove();
        setBoardMode(root,'crafted');
        setTimeout(()=>{
          const live=panel();if(!live)return;
          markSemanticPositions(live);updateLayoutClasses(live);zoomExtents();
          const next=nextUndrawnNativeIndex(live);if(next!=null)openAttune(next);
        },0);
      });
      composer.querySelector('.relphi-surface-composer-close')?.addEventListener('click',()=>closeSurfaceQuestionComposer({complete:completeOnCancel}));
    };
    render();
    document.body.appendChild(composer);
    return true;
  }

  function unpackSuggestionsForCard(index) {
    const root=panel(),snap=currentSnapshot()||{},card=cardDataAt(index)||{};
    const cardId=String(card.card_id||cardAt(index,root)?.dataset?.rowCard||'');
    const title=String(ledgerBridge()?.titleFor?.(cardId)||card.title||card.name||cardId||'this card').trim();
    const reversed=focusCardIsReversed(index);
    const name=title+(reversed?' reversed':'');
    const sourceMeta=snap.rowPositionMeta?.[index]||snap.rowActiveLayout?.positions?.[index]||{};
    const sourcePack=String(sourceMeta.drawScope||snap.rowDrawScope||'full');
    const base={pack:'full',cardCount:1,linkTo:'',sourceKind:'unpack',derivedFromPack:sourcePack,derivedFromIndex:index,derivedFromCard:cardId,derivedFromReversed:reversed};
    return [
      {...base,text:'What is '+name+' asking me to understand more deeply?'},
      {...base,text:'What part of '+name+' is most important for me to examine now?'},
      {...base,text:'What would help me work constructively with '+name+'?'},
      {...base,text:'What is '+name+' revealing that I have not yet named?'},
      {...base,text:'What tension inside '+name+' deserves closer attention?'},
      {...base,text:'What becomes possible if I fully understand '+name+'?'},
      {...base,text:'What practical response does '+name+' invite from me?'}
    ];
  }

  function surfacedSuggestionPool(kind) {
    const session=surfaceReadingSession;
    if(!session)return [];
    const index=session.kinds?.indexOf?.(kind);
    if(!Number.isInteger(index)||index<0)return [];
    const card=cardDataAt(index)||{};
    const base={pack:'full',cardCount:1,linkTo:'',sourceKind:kind,derivedFromPack:SURFACE_PACK_BY_KIND[kind]||'',derivedFromIndex:index,derivedFromCard:String(card.card_id||cardAt(index)?.dataset?.rowCard||''),derivedFromReversed:focusCardIsReversed(index)};
    const make=text=>({...base,text});
    if(kind==='planet'){
      const planet=surfacePlanet(card)||'this planet';
      return [
        make('What is '+planet+' asking me to understand about this matter?'),
        make('Where is '+planet+' most active in this matter?'),
        make('What is '+planet+' asking me to value or reconsider here?'),
        make('What is being revealed through '+planet+' that I have not yet named?'),
        make('How can I work more consciously with '+planet+' in this situation?')
      ];
    }
    if(kind==='sign'){
      const sign=String(card?.astrology?.sign||'').trim()||'this sign';
      return [
        make('How is '+sign+' shaping the way this situation is being expressed?'),
        make('What is '+sign+' making visible about this situation?'),
        make('Where is the '+sign+' pattern strongest here?'),
        make('What does '+sign+' ask me to approach differently?'),
        make('What possibility opens when I work consciously with '+sign+'?')
      ];
    }
    if(kind==='need'){
      const need=surfaceNeed(card)||'this need';
      return [
        make('What does the unmet need for '+need+' ask me to recognize?'),
        make('Where is the need for '+need+' most alive in this situation?'),
        make('What is obstructing '+need+' here?'),
        make('What would genuinely support '+need+' now?'),
        make('How is '+need+' changing the meaning of this situation?')
      ];
    }
    if(kind==='court'){
      const formula=surfaceCourtFormula(card)||'this court pattern';
      return [
        make('How is '+formula+' carrying this situation?'),
        make('Where is '+formula+' embodied most clearly here?'),
        make('What role is '+formula+' asking me to take or recognize?'),
        make('What is distorted or underdeveloped in '+formula+' here?'),
        make('How can '+formula+' be expressed more skillfully?')
      ];
    }
    if(kind==='pip'){
      const number=surfacePipNumber(card);
      const form=[card?.element,HOUSE_ORDINALS[number-1] ? HOUSE_ORDINALS[number-1]+' House' : '',MODE_BY_PIP[number]||''].filter(Boolean).join(' · ')||'this form';
      return [
        make('What form is this taking through '+form+'?'),
        make('Where is the pattern of '+form+' most concrete right now?'),
        make('What pressure or movement is '+form+' describing?'),
        make('What is '+form+' trying to become?'),
        make('What changes if I respond directly to '+form+'?')
      ];
    }
    if(kind==='ace'){
      const element=String(card?.element||'').trim()||'this element';
      return [
        make('What is taking root materially through '+element+'?'),
        make('What new beginning is '+element+' offering here?'),
        make('What seed in '+element+' needs attention now?'),
        make('What would help this '+element+' beginning develop?'),
        make('What is the first concrete expression of this '+element+' potential?')
      ];
    }
    if(kind==='primordial'){
      const element=surfacePrimordialElement(card)||'this primordial principle';
      return [
        make('What does the primordial '+element+' principle reveal about this matter?'),
        make('Where is the primordial '+element+' principle operating most strongly?'),
        make('What is the '+element+' principle asking me to notice first?'),
        make('What becomes clearer when I view this through '+element+'?'),
        make('How should I respond to the '+element+' principle surfacing here?')
      ];
    }
    return [];
  }

  function nextSurfaceSuggestion(rows, cursor=0) {
    const normalized=new Set(rows.map(row=>String(row.text||'').replace(/\s+/g,' ').trim().toLowerCase()).filter(Boolean));
    const sources=[];
    rows.forEach(row=>{
      const key=String(row.sourceKind||'');
      const sourceIndex=Number.isInteger(row.derivedFromIndex)?row.derivedFromIndex:null;
      const token=key+':'+String(sourceIndex??'');
      if(key && key!=='authored' && !sources.some(item=>item.token===token)) sources.push({token,key,sourceIndex});
    });
    if(!sources.length && surfaceReadingSession?.kinds?.length) surfaceReadingSession.kinds.forEach(key=>sources.push({token:key+':',key,sourceIndex:null}));
    if(!sources.length)return null;
    for(let offset=0;offset<sources.length;offset++){
      const source=sources[(cursor+offset)%sources.length];
      const pool=source.key==='unpack' && Number.isInteger(source.sourceIndex)
        ? unpackSuggestionsForCard(source.sourceIndex)
        : surfacedSuggestionPool(source.key);
      const candidate=pool.find(item=>!normalized.has(String(item.text||'').replace(/\s+/g,' ').trim().toLowerCase()));
      if(candidate)return {candidate,nextCursor:(cursor+offset+1)%sources.length};
    }
    return null;
  }

  function unpackSurfaceCard(index) {
    const session=surfaceReadingSession;
    const root=panel();
    if(!session||!root||!Number.isInteger(index)||!cardAt(index,root))return false;
    const snap=currentSnapshot()||{};
    const labels=Array.isArray(snap.shortListPositionLabels)?snap.shortListPositionLabels:[];
    if(labels.length>=MAX_POSITIONS){
      showBoardToast('This reading has reached the 78-card board limit.',{title:'See What Surfaces',duration:4200});
      return false;
    }
    root.querySelector('.relphi-board-toast')?.remove();
    closeFocus({acknowledge:true,advanceSurface:false});
    return openSurfaceQuestionComposer(unpackSuggestionsForCard(index),{
      title:'Unpack this card',
      intro:'Choose a suggested question or write your own. Nothing is added to the reading until you approve it.',
      completeOnCancel:true
    });
  }

  function surfaceReadingComplete(root=panel()) {
    const session=surfaceReadingSession;
    if (!session || !session.followupsGenerated || session.followupDecisionPending || session.composerOpen || !root) return false;
    const total=Math.min(MAX_POSITIONS,session.initialCount+session.followupCount);
    return total>0 && Array.from({length:total},(_,index)=>index).every(index=>!!cardAt(index,root));
  }
  function revealCompletedSurfaceBoard(root=panel()) {
    const session=surfaceReadingSession;
    if (!session || session.completionShown || !surfaceReadingComplete(root)) return false;
    session.completionShown=true;
    closeAttune();
    closeFocus({acknowledge:true,advanceSurface:false});
    setTimeout(()=>{
      const next=panel();
      if (!next) return;
      zoomExtents();
      showBoardToast('Every current referent has been answered. Open any card and choose “Unpack this card” to continue, or conclude the reading.',{
        title:'See What Surfaces · Current branch complete',
        duration:0,
        actionLabel:'Conclude Reading',
        onAction:()=>{
          const active=panel();
          if(!active)return;
          concludeSacredReading(active);
        }
      });
    },0);
    return true;
  }
  function maybeGenerateSurfaceFollowups(root=panel()) {
    const session=surfaceReadingSession;
    if (!session || !root || session.composerOpen) return;
    if (!session.followupsGenerated) {
      if (session.kinds.some((_,index)=>!cardAt(index,root))) return;
      const draws={};
      session.kinds.forEach((kind,index)=>{draws[kind]=cardDataAt(index);});
      const entries=suggestionsFromSurface({surfaceDraws:draws}).map(item=>({...item,cardCount:1,linkTo:'',selected:true}));
      session.followupsGenerated=true;
      session.followupCount=0;
      session.followupDecisionPending=true;
      if(entries.length){
        openSurfaceQuestionComposer(entries,{
          title:'What surfaced next',
          intro:'Relphi has suggestions, but these are options—not automatic follow-ups. Choose what to ask, adjust each draw, or write your own.',
          completeOnCancel:true
        });
        return;
      }
      session.followupDecisionPending=false;
    }
    revealCompletedSurfaceBoard(root);
  }

  function usesAuthoredSpreadGeometry(prefab) {
    const protectedIds=new Set(['saturn-square-9','celtic-cross-10',POLARITIES_ID,HOUSE_AXES_ID,RECURSION_ID,LEGACY_RECURSION_ID,...Object.keys(SHAPED_SPREADS)]);
    return protectedIds.has(prefab?.id) || protectedIds.has(prefab?.basedOn);
  }
  function adaptiveReadingPrefab(prefab) {
    if(!prefab || usesAuthoredSpreadGeometry(prefab) || !Array.isArray(prefab.positions))return prefab;
    const ordered=prefab.positions.map((entry,index)=>({entry,index}))
      .sort((a,b)=>(Number(a.entry.drawOrder)||a.index+1)-(Number(b.entry.drawOrder)||b.index+1));
    const fitted=genericPositions(ordered.map(({entry},index)=>String(entry.label||`Position ${index+1}`)));
    const transformed=ordered.map(({entry,index},order)=>({
      index,entry:{...entry,transform:fitted[order].transform,openTransform:null}
    }));
    const positions=prefab.positions.slice();
    transformed.forEach(({index,entry})=>{positions[index]=entry;});
    return {...prefab,positions};
  }
  function launchConfiguredReading(root,draft) {
    const prefabs=prefabBridge();let prefab=adaptiveReadingPrefab(draftPrefab(draft));
    const felt=root?.querySelector('.card-row-workspace'),viewport={width:felt?.clientWidth||1000,height:felt?.clientHeight||580};
    if(prefab?.id===POLARITIES_ID)prefab={...prefab,positions:polarityPositions(null,viewport)};
    if(prefab?.id===HOUSE_AXES_ID){const sky=window.RelphiSkyConnector?.context?.();if(!sky?.enabled||sky.cusps?.length!==12){showBoardToast(sky?.houseError||'Connect a sky or select an Ascendant with Whole Sign houses first.',{title:'House Polarities'});return false;}prefab={...prefab,positions:polarityPositions(sky.cusps,viewport),houseSystem:sky.houseSystem,connectedSkyId:sky.savedSkyId,ascendantSign:sky.ascendantSign};}
    const craftedPath=String(optionsSession?.path||'');
    if(!optionsBridge()||!prefabs||!prefab?.positions?.length||!craftedPath||readingActive())return false;
    const cardSource=optionsSession?.sacredCardSource==='physical'?'physical':'digital';
    const layout={...prefab,relphiCraftedPath:craftedPath,
      positions:prefab.positions.map(position=>({...position,craftedPath,cardSource})),
      rules:{...prefab.rules,drawScope:draft.pack,allowRepeats:!!draft.repeats,allowReversals:!!draft.reversals}};
    const wasOpen=settingsOpen;
    sacredResumeGateHandled=true;
    // The native layout transaction establishes the method, referents, appearance
    // and drawing rules before emitting its one render. No intermediate board.
    settingsOpen=false;
    if(!prefabs.applyLayout(layout,{readingMethod:craftedPath,appearance:normalizedTemplateAppearance(prefab),
      keywordTags:draft.pack==='tags'?(draft.keywordTags||[]).slice():[],
      keywordMatchMode:draft.keywordMatchMode==='all'?'all':'any'})){
      settingsOpen=wasOpen;
      return false;
    }
    markSettingsConfirmed();
    optionsSession=null;
    root.querySelector('.relphi-reading-options-drawer')?.remove();
    setBoardMode(root,'crafted');
    setTimeout(()=>{markSemanticPositions(root);updateLayoutClasses(root);zoomExtents();},0);
    return true;
  }

  function applyOptions(root = panel()) {
    if (!optionsSession || !root || readingActive() || !configuringCrafted()) return;
    const session=optionsSession;
    if(!session.path||session.pathCollapsed)return;
    let draft=clone(session.draft);
    if(session.path==='bespoke'&&(!draft.labels.length||draft.labels.some(label=>!String(label||'').trim()))){showBoardToast('Enter a question before confirming.',{title:'Bespoke'});return;}
    if(['bespoke','astro','blocks'].includes(session.path)){
      const expanded=expandBespokeDraftForLaunch(draft);
      if(!expanded.draft){
        showBoardToast('This reading requests '+expanded.total+' cards. The current safety limit is '+MAX_POSITIONS+'. Reduce the card count or number of questions before starting.',{title:'Bespoke',duration:6200});
        return;
      }
      draft=expanded.draft;
    }
    draft.stickers=true;
    const structural=optionsStructuralChanged(session);
    const surfaceKinds=session.path==='surface' ? selectedSurfaceKinds(session) : [];
    if(session.path==='astro'&&!session.astrologyResolved){showBoardToast('Choose and prepare the sky before starting the Astrological Tarot Reading.',{title:'Astrological Tarot Reading',duration:5200});return}
    const astrologyRequested=session.path==='astro'&&!!session.astrologyResolved;
    if(astrologyRequested){writeStickerVisibility(draft.stickers);surfaceReadingSession=null;recursionSession=null;recursionPortalLevel=0;if(!launchConfiguredReading(root,draft)){showBoardToast('The reading layout could not be established. Your Astrological Tarot setup has been kept open.',{title:'Astrological Tarot Reading',duration:5200});return}showBoardToast('Your selected astrological questions are established. Attune to the first referent before revealing its card.',{title:'Astrological Tarot Reading',duration:0,actionLabel:'Draw',onAction:()=>{const next=nextUndrawnNativeIndex(panel());if(next!=null)drawReferent(next);}});return}
    if(session.path==='surface'){
      if(!surfaceKinds.length)return;
      writeStickerVisibility(draft.stickers);
      surfaceReadingSession={kinds:surfaceKinds.slice(),initialCount:surfaceKinds.length,cardSource:session.sacredCardSource==='physical'?'physical':'digital',followupsGenerated:false,followupCount:0,followupDecisionPending:false,composerOpen:false,completionShown:false,conclusionOffered:false};
      recursionSession=null;recursionPortalLevel=0;
      if(!launchConfiguredReading(root,draft)){
        surfaceReadingSession=null;
        showBoardToast('The See What Surfaces reading could not be established. Your setup has been kept open.',{title:'See What Surfaces',duration:5200});
        return;
      }
      // Start Reading is the only start action. Go directly into the first sacred attunement.
      setTimeout(()=>{const next=nextUndrawnNativeIndex(panel());if(next!=null)drawReferent(next);},0);
      return;
    }
    const recursionRequested=[RECURSION_ID,LEGACY_RECURSION_ID].includes(draft.templateId) || [RECURSION_ID,LEGACY_RECURSION_ID].includes(draft.basedOnTemplateId);
    const crowleyRequested=draft.templateId==='crowley-harmonic-divination-12' || draft.basedOnTemplateId==='crowley-harmonic-divination-12';
    if(session.path==='templates' && crowleyRequested){
      if(!window.RelphiCrowleyHarmonicBridge?.start){showBoardToast('The Opening of the Key is not ready. Try again after its method has loaded.',{title:'Opening of the Key'});return;}
      const method=templateById('crowley-harmonic-divination-12');
      if(!method)return;
      // Opening of the Key is a method, not a twelve-question spread. Clear any
      // Bespoke/question residue and establish only the method identity; its
      // helper owns the five operations and their changing structures.
      draft.templateId=method.id;
      draft.basedOnTemplateId=method.id;
      draft.labels=[];
      draft.positionPacks=[];
      draft.positionSettings=[];
      draft.templateName=method.name;
      draft.reversals=false;
      draft.repeats=false;
      const bridge=optionsBridge();
      const snap=bridge?.capture?.();
      if(!bridge||!snap)return;
      sacredResumeGateHandled=true;
      Object.assign(snap,{rowSacredMethod:'templates',shortList:[],shortListSelection:[],shortListPositionLabels:[],shortListPositionCardIds:[],rowEnvelopeLayout:{},rowCardTransforms:{},rowPositionMeta:[],rowCardReversals:{},rowCardManual:[],rowCardFaceDown:[],rowLayoutLocked:true,rowLayoutDesignMode:false,rowAllowReversals:false,rowAllowRepeats:false,rowDrawScope:'full',rowActiveLayout:{...clone(method),cardCount:0,positions:[]}});
      bridge.restore(snap,{clearHistory:true});
      optionsSession=null;
      markSettingsConfirmed();
      root.querySelector('.relphi-reading-options-drawer')?.remove();
      root.querySelector('.relphi-free-settings')?.remove();
      setBoardMode(root,'crafted');
      ensureBoardChrome(root);
      syncZoomToolbarVisibility(root);
      setTimeout(()=>{
        window.RelphiCrowleyHarmonicBridge?.start?.();
        document.dispatchEvent(new Event('relphi:drawing-board-rendered'));
      },0);
      return;
    }
    // Every ordinary Crafted path must cross the same atomic launch boundary.
    // Leaving Templates / Building Blocks on the legacy clear-and-reapply path
    // gives enhance() a chance to reinterpret the new structure as setup state.
    if(session.path==='bespoke' || session.path==='templates' || session.path==='blocks'){
      const pathTitle=session.path==='bespoke'?'Bespoke':session.path==='templates'?'Templates':'Building Blocks';
      writeStickerVisibility(draft.stickers);
      surfaceReadingSession=null;
      recursionSession=recursionRequested ? {level:1,maxLevel:1,complete:false} : null;
      recursionPortalLevel=0;
      if(!launchConfiguredReading(root,draft)){
        showBoardToast('The reading layout could not be established. Your setup has been kept open.',{title:pathTitle,duration:5200});
        return;
      }
      if(recursionSession && recursionActive()){
        showBoardToast('Each level takes the shape of the Relphi logo. The active black circle opens white, then holds its card. When Mem, Aleph, and Shin are complete, the red Earth circle wakes up as the portal. The depth control marks your progress.',{
          title:'Relphi Recursive Reading',duration:0,actionLabel:'Enter Level 1',
          onAction:()=>{const first=recursionIndicesForLevel(1)[0];if(Number.isInteger(first))openAttune(first);}
        });
      }else{
        showBoardToast('Your '+pathTitle.toLowerCase()+' referents and draw settings are established. Choose cards for the referents.',{title:pathTitle,duration:0,actionLabel:'Draw',onAction:()=>{const next=nextUndrawnNativeIndex(panel());if(next!=null)drawReferent(next);}});
      }
      return;
    }
    surfaceReadingSession=surfaceKinds.length ? {kinds:surfaceKinds.slice(),initialCount:surfaceKinds.length,followupsGenerated:false,followupCount:0,followupDecisionPending:false,composerOpen:false,completionShown:false} : null;
    if(astrologyRequested) surfaceReadingSession=null;
    recursionSession=recursionRequested ? {level:1,maxLevel:1,complete:false} : null;
    recursionPortalLevel=0;
    writeStickerVisibility(draft.stickers);
    optionsSession=null;
    root.querySelector('.relphi-reading-options-drawer')?.remove();
    setBoardMode(root,boardHasCraftedStructure(root)?'referents':'board');
    if (structural && currentCardCount(root)===0) {
      const clear=root.querySelector('#clearShortList');
      clear?.click();
      const prefab=draftPrefab(draft);
      if (prefab.positions.length) prefabBridge()?.applyLayout?.(prefab);
      applyDrawSettings(draft);
    } else {
      applyDrawSettings(draft);
    }
    if(astrologyRequested && currentCardCount(root)===0){
      const prefab=draftPrefab(draft);
      if(prefab.positions.length) prefabBridge()?.applyLayout?.(prefab);
      applyDrawSettings(draft);
    }
    setTimeout(()=>{
      enhance(panel());
      zoomExtents();
      if (recursionSession && recursionActive()) {
        showBoardToast('Each level takes the shape of the Relphi logo. The active black circle opens white, then holds its card. When Mem, Aleph, and Shin are complete, the red Earth circle wakes up as the portal. The depth control marks your progress.',{
          title:'Relphi Recursive Reading',
          duration:0,
          actionLabel:'Enter Level 1',
          onAction:()=>{
            const first=recursionIndicesForLevel(1)[0];
            if (Number.isInteger(first)) openAttune(first);
          }
        });
      } else if (surfaceReadingSession) {
        const astrologySurface=!!surfaceReadingSession.astrology;
        showBoardToast(astrologySurface?'Draw the three surface cards. Their correspondences can now be compared against the resolved sky data as the astrological question engine is connected.':surfaceGuidance(),{
          title:astrologySurface?'Astrological Tarot Reading':'See What Surfaces',
          duration:0,
          actionLabel:'Begin reading',
          onAction:()=>{
            const next=nextUndrawnNativeIndex(panel());
            if (next!=null) openAttune(next);
          }
        });
      } else {
        showBoardToast('Your referents and draw settings are established. The Drawing Board is ready.',{title:'Reading ready',duration:4600});
      }
    },0);
  }

  function acknowledgeCelticCrossing() {
    const state=currentPrefabState();
    const layout=state.activeLayout;
    if (layout?.id!=='celtic-cross-10' && layout?.basedOn!=='celtic-cross-10') return false;
    const bridge=optionsBridge(); if (!bridge) return false;
    const snap=bridge.capture();
    const metaList=Array.isArray(snap.rowPositionMeta) ? snap.rowPositionMeta : [];
    const crossingIndex=metaList.findIndex(meta=>meta?.role==='crossing' || meta?.id==='crossing');
    const coveringIndex=metaList.findIndex(meta=>meta?.role==='covering' || meta?.id==='covering');
    if (crossingIndex<0 || coveringIndex<0) return false;
    const meta=metaList[crossingIndex] || {};
    if (meta.celticCrossAcknowledged) return false;
    const covering=snap.rowEnvelopeLayout?.[coveringIndex] || snap.rowEnvelopeLayout?.[String(coveringIndex)] || {x:.20*CANVAS_W,y:.34*CANVAS_H};
    snap.rowEnvelopeLayout ||= {};
    snap.rowCardTransforms ||= {};
    snap.rowPositionMeta ||= [];
    snap.rowEnvelopeLayout[crossingIndex]={x:Number(covering.x),y:Number(covering.y)};
    snap.rowCardTransforms[crossingIndex]={...(snap.rowCardTransforms[crossingIndex]||{}),scale:.48,rotation:90,zIndex:30};
    snap.rowPositionMeta[crossingIndex]={...meta,celticCrossAcknowledged:true};
    const activeCrossing=snap.rowActiveLayout?.positions?.find(position=>position?.id==='crossing' || position?.role==='crossing');
    if (activeCrossing) activeCrossing.transform=clone(CELTIC_CROSS.positions[1].crossedTransform);
    bridge.restore(snap);
    setTimeout(zoomExtents,0);
    return true;
  }

  function focusItem(index, root = panel()) {
    return root?.querySelector(`.card-row-board>.card-row-item[data-row-index="${index}"]`) || null;
  }
  function cardAt(index, root = panel()) { return focusItem(index,root)?.querySelector('[data-row-card]') || null; }
  function revealedCardAt(index,root=panel()){const card=cardAt(index,root);return card?.dataset.rowFaceDown==='true'?null:card;}
  async function turnDealtCard(index,{keyboard=false}={}){
    const card=cardAt(index);
    if(activeDraw||!canDraw()||card?.dataset.rowFaceDown!=='true')return false;
    activeDraw=true;
    const motion=drawUIPrefs().animations&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    try{
      const back=card.closest('.card-row-card-wrap');
      if(motion){const img=focusArtImage(card);if(img){img.loading='eager';try{await img.decode();}catch(_){}}await optionsBridge()?.prepareTurnArt?.(index);}
      let fold=null;
      if(motion&&back?.animate)try{
        fold=back.animate([{scale:'1 1'},{scale:'0.001 1'}],{duration:240,fill:'forwards',easing:'ease-in'});
        await fold.finished;
      }catch(_){}
      if(!optionsBridge()?.revealCard?.(index,{turning:true,keyboard})){fold?.cancel();return false;}
      fold?.cancel();
      const face=cardAt(index),front=face?.closest('.card-row-card-wrap');
      if(motion&&front?.animate)try{
        const edge=front.animate([{scale:'0.001 1'},{scale:'0.001 1'}],{duration:1,fill:'forwards'});
        const img=focusArtImage(face);if(img){img.loading='eager';try{await img.decode();}catch(_){}}
        const unfold=front.animate([{scale:'0.001 1'},{scale:'1 1'}],{duration:280,easing:'ease-out'});edge.cancel();await unfold.finished;
      }catch(_){} 
      completeReadingDraw(index);
      if(keyboard)face?.focus({preventScroll:true});
      optionsBridge()?.finishDescriptionTurn?.(index,{keyboard,motion});
      return true;
    }finally{activeDraw=false;ensureBoardChrome(panel());}
  }
  function positionLabel(index, root = panel()) {
    const snap=currentSnapshot() || {};
    return String(snap.shortListPositionLabels?.[index] || `Position ${index+1}`);
  }
  function focusCardIsReversed(index, root = panel()) {
    const item=focusItem(index,root);
    const card=cardAt(index,root);
    return !!item?.classList?.contains('is-row-reversed') || card?.dataset?.rowReversed === 'true' || !!card?.classList?.contains('is-row-reversed');
  }
  function focusArtImage(card) {
    const art=card?.querySelector?.('.or-card-art');
    if (art?.tagName === 'IMG') return art;
    return art?.querySelector?.('img') || card?.querySelector?.('img') || null;
  }
  function addFocusSurfaceContext(entry,index,cardId) {
    entry.querySelectorAll('[data-relphi-focus-surface-context]').forEach(node=>node.remove());
    const snap=currentSnapshot() || {};
    const scope=String(snap.rowPositionMeta?.[index]?.drawScope || snap.rowActiveLayout?.positions?.[index]?.drawScope || '');
    if (scope!=='courts') return;
    const card=(Array.isArray(window.RELPHI_TAROT_CARDS)?window.RELPHI_TAROT_CARDS:[]).find(item=>item?.card_id===cardId);
    if (!isPrincessPage(card)) return;
    const formula=surfaceCourtFormula(card);
    const section=document.createElement('section');
    section.className='interpretation-card--priority relphi-focus-surface-context';
    section.dataset.relphiFocusSurfaceContext='princess-page';
    const heading=document.createElement('h3'); heading.textContent='Next-generation embodiment';
    const body=document.createElement('p'); body.textContent='Page/Princess · '+formula+' · Earth carries the suit element into tangible form.';
    section.append(heading,body);
    const block=entry.querySelector('.full-entry-title-block');
    if (block) block.appendChild(section); else entry.prepend(section);
  }
  function replaceFocusArt(reader, artSource, cardId, reversed) {
    const frame=reader.querySelector('.relphi-focus-art-frame');
    if (!frame) return;
    const previous=frame.querySelector('.relphi-focus-art');
    const art=document.createElement('img');
    art.className='relphi-focus-art';
    art.alt=((artSource?.alt || ledgerBridge()?.titleFor?.(cardId) || 'Tarot card') + (reversed ? ' — reversed' : ''));
    art.decoding='async';
    art.loading='eager';
    art.classList.toggle('is-reversed',reversed);
    if (previous) previous.replaceWith(art); else frame.appendChild(art);
    const src=artSource?.dataset?.relphiFullSrc || artSource?.currentSrc || artSource?.src || '';
    if (src) art.src=src;
  }
  function renderFocusEntry(reader, index) {
    const card=cardAt(index);
    const cardId=String(card?.dataset?.rowCard || '');
    const reversed=focusCardIsReversed(index);
    const entry=reader.querySelector('.relphi-focus-entry');
    const position=reader.querySelector('.relphi-focus-position');
    const reversedBadge=reader.querySelector('.relphi-focus-reversed-badge');
    const unpack=reader.querySelector('.relphi-focus-unpack');
    const positionText=positionLabel(index);
    reader.classList.toggle('has-long-referent',positionText.length>320);
    const polarity=polarityRound(index);
    if (position) position.textContent=polarity?polarityHeading(polarity)+' · '+positionText:positionText;
    if (reversedBadge) reversedBadge.hidden=!reversed;
    if (unpack) {
      const count=Array.isArray((currentSnapshot()||{}).shortListPositionLabels)?(currentSnapshot()||{}).shortListPositionLabels.length:configuredPositionCount();
      unpack.hidden=!surfaceReadingSession || !card || count>=MAX_POSITIONS;
    }

    replaceFocusArt(reader,focusArtImage(card),cardId,reversed);
    if (entry) {
      const source=ledgerBridge()?.drawingBoardReadingEntries?.().find(item=>item.index===index);
      const title=source?.title||ledgerBridge()?.titleFor?.(cardId)||cardId;
      const previewRef=document.body.dataset.relphiLedgerPreviewRef||'';
      const exactPreview=/^[0-9a-f]{40}$/i.test(previewRef);
      const target=new URL(exactPreview?'/drawing-board-preview/tarot.html':'/tarot.html',location.origin);
      if(exactPreview)target.searchParams.set('ref',previewRef);
      target.searchParams.set('card',cardId);
      target.searchParams.set('filter',title.split(' / ')[0]);
      entry.innerHTML='<div class="full-entry-title-block"><h2>'+escapeHtml(title)+'</h2>'+
        (source?.association?'<p class="relphi-reading-text-association">'+escapeHtml(source.association)+'</p>':'')+
        '<section class="interpretation-card--priority"><h3>Relphi-derived '+(reversed?'reversed ':'')+'interpretation</h3><p>'+escapeHtml(source?.interpretation||'')+'</p></section>'+
        (source?.skyHits?.length?'<section><h3>Sky Connector</h3>'+source.skyHits.map(hit=>'<p>'+escapeHtml(hit.placement)+(hit.referents?.length?' · '+escapeHtml(hit.referents.join(' · ')):'')+'</p>').join('')+'</section>':'')+
        '<a class="relphi-focus-ledger-link" href="'+escapeHtml(target.href)+'" target="_blank" rel="noopener">Full card entry in Tarot Ledger ↗</a></div>';
      addFocusSurfaceContext(entry,index,cardId);
      entry.scrollTop=0;
    }
  }

  // Focus exports use the same canonical reading entry as the board's existing text export.
  function focusExportData(reader) {
    const index=Number(reader?.dataset.focusIndex);
    if (!Number.isInteger(index) || !cardAt(index)) return null;
    const card=cardAt(index);
    const cardId=String(card.dataset.rowCard||'');
    const reversed=focusCardIsReversed(index);
    const entries=ledgerBridge()?.drawingBoardReadingEntries?.() || [];
    const source=entries.find(item=>item.index===index)||{};
    const title=String(ledgerBridge()?.titleFor?.(cardId) || source.title || cardId.replace(/_/g,' ')).trim();
    const interpretation=String(source.interpretation||'').trim();
    const image=focusArtImage(cardAt(index));
    return {position:positionLabel(index),title,reversed,interpretation,image,cardId};
  }
  function focusExportText(data) {
    return [data.position,data.title+(data.reversed?' · reversed':''),data.interpretation].filter(Boolean).join('\n\n');
  }
  async function focusExportPng(data) {

    // Always use the bundled full-resolution RWS artwork from this preview's own
    // branch, not a hotlink to production or a low-resolution board rendition.
    // Resolve relative to this page so nested branch previews use their own copy.
    const cardId=String(data.cardId || '');
    if (!/^[a-z0-9_]+$/.test(cardId)) throw new Error('Card artwork identifier is unavailable.');
    const exportUrl=new URL('assets/tarot/rws/'+cardId+'.webp',document.baseURI);
    const exportImage=new Image();
    exportImage.crossOrigin='anonymous';
    exportImage.src=exportUrl.href;
    try { await exportImage.decode(); }
    catch (_) { throw new Error('Bundled card artwork could not be loaded for export.'); }
    if (!exportImage.naturalWidth) throw new Error('Bundled card artwork is unavailable.');
    // The PNG is a standalone branded reading. Load the existing Relphi mark
    // from this preview's origin so the canvas remains origin-clean.
    const logo=new Image();
    logo.crossOrigin='anonymous';
    logo.src=new URL('assets/relphi-logo-tight.svg',document.baseURI).href;
    try { await logo.decode(); }
    catch (_) { throw new Error('Oracle of Relphi logo could not be loaded for export.'); }
    if (!logo.naturalWidth) throw new Error('Oracle of Relphi logo is unavailable.');
    // Match the site's Montserrat family before measuring or painting any text.
    if (document.fonts?.load) {
      try {
        await Promise.all([
          document.fonts.load('700 30px Montserrat'),
          document.fonts.load('600 26px Montserrat'),
          document.fonts.load('400 24px Montserrat')
        ]);
      } catch (_) {}
    }
    const width=900, pad=56, artWidth=360, artHeight=624;
    const canvas=document.createElement('canvas');
    canvas.width=width;
    const context=canvas.getContext('2d');
    if (!context) throw new Error('PNG rendering is unavailable.');
    const fontFamily='Montserrat, Arial, sans-serif';
    function wrap(text,font,maxWidth) {
      context.font=font;
      const rows=[];
      String(text||'').split(/\n/).forEach(paragraph=>{
        let line='';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
          const trial=line?line+' '+word:word;
          if (line && context.measureText(trial).width>maxWidth) {rows.push(line);line=word;}
          else line=trial;
        }
        rows.push(line);
      });
      return rows;
    }
    const positionFont='700 29px '+fontFamily;
    const titleFont='700 38px '+fontFamily;
    const meaningFont='400 25px '+fontFamily;
    const positionLines=wrap(data.position,positionFont,width-pad*2);
    const titleLines=wrap(data.title+(data.reversed?' · reversed':''),titleFont,width-pad*2);
    const meaningLines=wrap(data.interpretation,meaningFont,width-pad*2);
    const headerHeight=116, footerHeight=105;
    const contentHeight=pad+headerHeight+positionLines.length*42+35+artHeight+50+titleLines.length*52+20+meaningLines.length*40+pad+footerHeight;
    canvas.height=Math.max(1200,contentHeight);
    context.fillStyle='#fffdf8';context.fillRect(0,0,width,canvas.height);
    context.fillStyle='#171412';context.textAlign='left';
    context.drawImage(logo,pad,pad,72,72);
    context.font='700 32px '+fontFamily;
    context.fillText('Oracle of ',pad+90,pad+47);
    const brandLead=context.measureText('Oracle of ').width;
    context.fillStyle='#dc1f18';
    context.fillText('Relphi',pad+90+brandLead,pad+47);
    context.strokeStyle='#d8cec5';context.lineWidth=2;
    context.beginPath();context.moveTo(pad,pad+headerHeight-13);context.lineTo(width-pad,pad+headerHeight-13);context.stroke();
    let y=pad+headerHeight+28;
    context.fillStyle='#dc1f18';context.font=positionFont;context.textAlign='center';
    positionLines.forEach(line=>{context.fillText(line,width/2,y);y+=42;});
    y+=34;
    context.save();
    if (data.reversed) {context.translate(width/2,y+artHeight/2);context.rotate(Math.PI);context.drawImage(exportImage,-artWidth/2,-artHeight/2,artWidth,artHeight);}
    else context.drawImage(exportImage,(width-artWidth)/2,y,artWidth,artHeight);
    context.restore();
    y+=artHeight+50;
    context.fillStyle='#171412';context.font=titleFont;
    titleLines.forEach(line=>{context.fillText(line,width/2,y);y+=52;});
    y+=20;context.textAlign='left';context.font=meaningFont;
    meaningLines.forEach(line=>{context.fillText(line,pad,y);y+=40;});
    const footerY=canvas.height-footerHeight;
    context.strokeStyle='#d8cec5';
    context.beginPath();context.moveTo(pad,footerY);context.lineTo(width-pad,footerY);context.stroke();
    context.fillStyle='#dc1f18';context.font='600 24px '+fontFamily;context.textAlign='center';
    context.fillText('oracleofrelphi.com',width/2,footerY+47);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not create PNG.')),'image/png'));
  }
  function installFocusExports(reader) {
    const shell=reader.querySelector('.relphi-focus-shell');
    if (!shell) return;
    const actions=document.createElement('div');
    actions.className='relphi-focus-export-actions';
    actions.setAttribute('aria-label','Single card export');
    const status=document.createElement('span');
    status.className='relphi-focus-export-status';
    status.setAttribute('role','status');
    const action=(label,handler)=>{
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.addEventListener('click',async()=>{
        button.disabled=true;status.textContent='';
        try {const data=focusExportData(reader);if (!data) throw new Error('No card selected.');await handler(data);status.textContent=label+' complete.';}
        catch(error){status.textContent=error?.message || 'Export failed.';}
        finally{button.disabled=false;}
      });
      actions.appendChild(button);
    };
    action('Copy Text',async data=>{if(!await writeDrawingBoardClipboard(focusExportText(data)))throw new Error('Unable to copy text.');});
    action('Copy PNG',async data=>{
      if (!navigator.clipboard?.write || !window.ClipboardItem)throw new Error('PNG clipboard is unsupported in this browser.');
      const blob=await focusExportPng(data);
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    });
    action('Download PNG',async data=>{
      const blob=await focusExportPng(data);
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=(data.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'tarot-card')+(data.reversed?'-reversed':'')+'.png';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    actions.appendChild(status);
    shell.insertBefore(actions,shell.querySelector('footer'));
  }

  function keepFocusStripCurrentVisible(strip, centerCurrent = false) {
    requestAnimationFrame(()=>{
      if (!strip?.isConnected) return;
      const current=strip.querySelector('.is-current');
      if (!current) return;
      // Scroll only the thumbnail strip; scrollIntoView also scrolls the felt's
      // overflow ancestors and can move the dock and the spread off screen.
      const stripRect=strip.getBoundingClientRect(), cardRect=current.getBoundingClientRect();
      const left=cardRect.left-stripRect.left-strip.clientLeft;
      const right=left+cardRect.width;
      if(centerCurrent)strip.scrollLeft+=left-(strip.clientWidth-cardRect.width)/2;
      else if(left<0)strip.scrollLeft+=left;
      else if(right>strip.clientWidth)strip.scrollLeft+=right-strip.clientWidth;
    });
  }
  function renderFocusStrip(reader, index, options = {}) {
    if (recursionActive()) { renderRecursionFocusStrip(reader,index); return; }
    const polarity=polarityRound(index);
    const order=polarity?polarity.pair:orderedNativePositionIndices();
    const strip=reader.querySelector('.relphi-focus-strip');
    if (!strip) return;
    reader.classList.toggle('is-polarity-reading',!!polarity);
    if(polarity){
      reader.dataset.polarityRound=String(polarity.round+1);
      const next=reader.querySelector('.relphi-focus-next');
      const atEnd=index===polarity.pair[1];
      next.setAttribute('aria-label',atEnd?(polarity.round===5?'Review all twelve cards':'Next polarity round'):'Next card in polarity');
      next.title=next.getAttribute('aria-label');
      next.textContent=atEnd?(polarity.round===5?'Review all':'Next round'):'Next card';
    }
    const preserveScroll=options.preserveScroll !== false;
    const previousScroll=preserveScroll ? strip.scrollLeft : 0;
    const existing=new Map(Array.from(strip.querySelectorAll('[data-focus-position]')).map(node=>[node.dataset.focusPosition,node]));
    order.forEach((nativeIndex,logicalIndex)=>{
      const key=String(nativeIndex);
      let button=existing.get(key);
      if (!button) {
        button=document.createElement('button');
        button.type='button';
        button.dataset.focusPosition=key;
        button.addEventListener('click',event=>{
          if (Date.now()<suppressStripClickUntil) { event.preventDefault(); return; }
          navigateFocusTo(Number(button.dataset.focusPosition));
        });
        strip.appendChild(button);
      }
      existing.delete(key);
      button.classList.toggle('is-current',nativeIndex===index);
      button.classList.toggle('is-reversed',focusCardIsReversed(nativeIndex));
      const card=cardAt(nativeIndex);
      button.classList.toggle('is-empty',!card);
      const art=focusArtImage(card);
      const signature=art ? `${art.currentSrc||art.src||''}|${focusCardIsReversed(nativeIndex)?'r':'u'}|${logicalIndex}` : `empty|${logicalIndex}`;
      if (button.dataset.focusCardSignature!==signature) {
        button.dataset.focusCardSignature=signature;
        button.replaceChildren();
        const img=art?.cloneNode(true);
        if (img) {
          img.removeAttribute('loading');
          img.removeAttribute('decoding');
          button.appendChild(img);
        }
        const span=document.createElement('span');
        span.textContent=String(polarity?polarity.logical-polarity.logical%2+logicalIndex+1:logicalIndex+1);
        button.appendChild(span);
      }
      button.title=positionLabel(nativeIndex);
      button.setAttribute('aria-label',positionLabel(nativeIndex)+(card?(revealedCardAt(nativeIndex)?'':' · turn this card'):' · draw this position'));
      button.tabIndex=nativeIndex===index?0:-1;
    });
    existing.forEach(node=>node.remove());
    if (preserveScroll) strip.scrollLeft=previousScroll;
    keepFocusStripCurrentVisible(strip,!preserveScroll);
  }
  function installFocusStripScrub(reader) {
    const strip=reader.querySelector('.relphi-focus-strip');
    if (!strip || strip.dataset.scrubReady==='true') return;
    strip.dataset.scrubReady='true';
    let gesture=null;
    const setFingerCard=nativeIndex=>{
      strip.querySelectorAll('[data-focus-position]').forEach(button=>{
        button.classList.toggle('is-under-finger',Number(button.dataset.focusPosition)===nativeIndex);
      });
    };
    const activateDrawn=nativeIndex=>{
      if (!Number.isInteger(nativeIndex) || !revealedCardAt(nativeIndex) || nativeIndex===focusIndex) return;
      navigateFocusTo(nativeIndex);
    };
    const drawnButtonAt=(x,y)=>{
      const hit=document.elementFromPoint(x,y)?.closest?.('.relphi-focus-strip [data-focus-position]');
      if (!hit || !strip.contains(hit)) return null;
      const nativeIndex=Number(hit.dataset.focusPosition);
      return Number.isInteger(nativeIndex) && revealedCardAt(nativeIndex) ? nativeIndex : null;
    };
    strip.addEventListener('pointerdown',event=>{
      if (event.button!=null && event.button!==0) return;
      const pressed=event.target.closest?.('[data-focus-position]');
      if (!pressed || !strip.contains(pressed)) return;
      const nativeIndex=Number(pressed.dataset.focusPosition);
      // Scrubbing is for already revealed cards only. An unrevealed thumbnail
      // retains its ordinary click/tap action and cannot turn during a drag.
      if (!Number.isInteger(nativeIndex) || !revealedCardAt(nativeIndex)) return;
      activateDrawn(nativeIndex);
      setFingerCard(nativeIndex);
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,target:nativeIndex,moved:false};
      strip.classList.add('is-scrubbing');
      strip.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    strip.addEventListener('pointermove',event=>{
      if (!gesture || event.pointerId!==gesture.id) return;
      const dx=event.clientX-gesture.x;
      const dy=event.clientY-gesture.y;
      if (!gesture.moved && Math.hypot(dx,dy)>=4) gesture.moved=true;
      if (!gesture.moved) return;
      const target=drawnButtonAt(event.clientX,event.clientY);
      if (target==null) {
        setFingerCard(null);
        return;
      }
      setFingerCard(target);
      if (target!==gesture.target) {
        gesture.target=target;
        activateDrawn(target);
      }
      event.preventDefault();
    });
    const finish=event=>{
      if (!gesture || event.pointerId!==gesture.id) return;
      const moved=gesture.moved;
      gesture=null;
      strip.classList.remove('is-scrubbing');
      strip.querySelectorAll('.is-under-finger').forEach(button=>button.classList.remove('is-under-finger'));
      if (moved) suppressStripClickUntil=Date.now()+280;
    };
    strip.addEventListener('pointerup',finish);
    strip.addEventListener('pointercancel',finish);
  }
  function installFocusSwipe(reader) {
    const main=reader.querySelector('.relphi-focus-main');
    if (!main) return;
    let gesture=null;
    main.addEventListener('pointerdown',event=>{
      if (event.pointerType==='mouse') return;
      if (event.target.closest('button,a,input,textarea,select,label,[contenteditable="true"]')) return;
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,time:Date.now()};
    });
    main.addEventListener('pointercancel',()=>{gesture=null;});
    main.addEventListener('pointerup',event=>{
      if (!gesture || event.pointerId!==gesture.id) return;
      const dx=event.clientX-gesture.x;
      const dy=event.clientY-gesture.y;
      const elapsed=Date.now()-gesture.time;
      gesture=null;
      if (elapsed>1400 || Math.abs(dx)<56 || Math.abs(dx)<=Math.abs(dy)*1.25) return;
      navigateFocusBy(dx<0?1:-1);
    });
  }
  // Selection belongs to the board. Consulting a card is an explicit action,
  // not a consequence of drawing, recording, or selecting it.
  function consultationTarget(root=panel()){
    return revealedCardAt(selectedReadingIndex,root)?selectedReadingIndex:orderedNativePositionIndices().find(i=>!!revealedCardAt(i,root));
  }
  function syncCardConsultation(root=panel()){
    if(!root)return;
    if(!revealedCardAt(selectedReadingIndex,root))selectedReadingIndex=-1;
    const consult=root.querySelector('#relphiFocusConsult');
    if(consult)consult.disabled=!Number.isInteger(consultationTarget(root))||configuringCrafted()||!!document.querySelector('.relphi-attune-reader,.relphi-deck-fan-dialog');
  }
  function selectReadingCard(index){
    selectedReadingIndex=selectedReadingIndex===index?-1:index;
    syncCardConsultation();
  }
  function completeReadingDraw(index){
    // Draw completion owns spread progression. Focus cannot be required for it.
    selectedReadingIndex=-1;
    syncCardConsultation();
    if(isCrossingPosition(index))acknowledgeCelticCrossing();
    // Surface follow-ups remain explicitly requested through Draw, not
    // an automatic interpretation or composer after the final card.
  }
  function openFocus(index) {
    const root=panel(); const card=revealedCardAt(index,root);
    if (!root || !card || !ledgerBridge()) return false;
    const existingReader=document.querySelector('.relphi-focus-reader');
    focusIndex=index;
    selectedReadingIndex=index;syncCardConsultation(root);
    if (existingReader) {
      recursionPortalLevel=0;
      existingReader.classList.remove('is-recursion-portal');
      const portal=existingReader.querySelector('.relphi-recursion-portal-focus');
      if (portal) portal.hidden=true;
      existingReader.dataset.focusIndex=String(index);
      existingReader.setAttribute('aria-label',positionLabel(index,root));
      renderFocusEntry(existingReader,index);
      renderFocusStrip(existingReader,index,{preserveScroll:true});
      document.body.classList.add('relphi-focus-open');
      lockFocusViewport();
      revealReaderQuestion(existingReader,'.relphi-focus-position-panel');
      return true;
    }
    const reader=document.createElement('section');
    reader.className='relphi-focus-reader';
    reader.dataset.focusIndex=String(index);
    reader.setAttribute('role','dialog');
    reader.setAttribute('aria-modal','true');
    reader.setAttribute('aria-label',positionLabel(index,root));
    reader.innerHTML=`<div class="relphi-focus-shell"><section class="relphi-focus-position-panel" aria-label="Reading question or position"><span class="relphi-focus-reversed-badge" hidden>Reversed</span><strong class="relphi-focus-position"></strong><button type="button" class="relphi-focus-close" aria-label="Close focused card">×</button></section><nav class="relphi-recursion-depth" aria-label="Recursion depth" hidden></nav><div class="relphi-focus-main"><section class="relphi-focus-art-pane" aria-label="Card art"><div class="relphi-focus-art-frame"></div><div class="relphi-focus-art-actions"><button type="button" class="relphi-focus-unpack" hidden>Unpack this card</button></div></section><article class="relphi-focus-entry tarot-detail" aria-label="Reading interpretation"></article><section class="relphi-recursion-portal-focus" hidden></section></div><footer><button type="button" class="relphi-focus-prev" aria-label="Previous position">‹</button><div class="relphi-focus-navigator"><div class="relphi-focus-strip" aria-label="Reading positions"></div></div><button type="button" class="relphi-focus-next" aria-label="Next position">›</button></footer></div>`;
    renderFocusEntry(reader,index);
    renderFocusStrip(reader,index,{preserveScroll:false});
    installFocusStripScrub(reader);
    installFocusExports(reader);
    reader.querySelector('.relphi-focus-close').addEventListener('click',()=>closeFocus({acknowledge:true}));
    reader.querySelector('.relphi-focus-unpack')?.addEventListener('click',()=>{
      const target=Number(reader.dataset.focusIndex);
      if(Number.isInteger(target))unpackSurfaceCard(target);
    });
    reader.querySelector('.relphi-focus-prev').addEventListener('click',()=>navigateFocusBy(-1));
    reader.querySelector('.relphi-focus-next').addEventListener('click',()=>navigateFocusBy(1));
    installFocusSwipe(reader);
    document.body.appendChild(reader);
    document.body.classList.add('relphi-focus-open');
    lockFocusViewport();
    revealReaderQuestion(reader,'.relphi-focus-position-panel');
    return true;
  }
  function isCrossingPosition(index) {
    if (index<0) return false;
    const snap=currentSnapshot() || {};
    return positionRoleAt(index,snap)==='crossing' || positionIdAt(index,snap)==='crossing';
  }
  function closeFocus({acknowledge=true,advanceSurface=true}={}) {
    const leaving=focusIndex;
    document.querySelector('.relphi-focus-reader')?.remove();
    document.body.classList.remove('relphi-focus-open');
    unlockFocusViewport();
    syncCardConsultation();
    focusIndex=-1;
    recursionPortalLevel=0;
    // Returning from Focus is a board reframe boundary. Recompute extents after
    // the overlay is gone so newly drawn / positioned cards are brought into view.
    requestAnimationFrame(()=>zoomExtents());
    if (acknowledge && isCrossingPosition(leaving)) acknowledgeCelticCrossing();
    if(surfaceReadingSession && panel()){

      optionsSession=null;
      setBoardMode(panel(),'crafted');
      if(acknowledge && advanceSurface && leaving>=0){
        setTimeout(()=>{
          const root=panel(),session=surfaceReadingSession;
          if(!root||!session||session.composerOpen||document.querySelector('.relphi-focus-reader'))return;
          // Closing/advancing Focus is the acknowledgement boundary. Never let
          // render/enhance race ahead of the card the user is still reading.
          if(nextUndrawnNativeIndex(root)!=null)return;
          maybeGenerateSurfaceFollowups(root);
        },0);
      }
    }
  }
  async function navigateFocusTo(nativeIndex) {
    const next=Number(nativeIndex);
    if (activeDraw || !Number.isInteger(next)) return;
    const leaving=focusIndex;
    const reader=document.querySelector('.relphi-focus-reader');
    // A deliberate Focus navigation to a dealt back turns exactly that card.
    // Use the board's single reveal transaction; never draw from the deck or
    // dismiss the reader. A deliberate Close during turnover stays closed.
    if(cardAt(next)?.dataset.rowFaceDown==='true'){
      if(!reader || !await turnDealtCard(next))return;
      if(document.querySelector('.relphi-focus-reader')!==reader || focusIndex!==leaving)return;
    }
    if (leaving>=0 && leaving!==next && isCrossingPosition(leaving)) acknowledgeCelticCrossing();
    if (revealedCardAt(next)) openFocus(next);
    else if (surfaceReadingSession || recursionActive() || craftedReadingActive()) drawReferent(next);
    else drawInto(focusItem(next),next);
  }
  function navigateFocusBy(delta) {
    if (activeDraw) return;
    if (recursionActive()) return navigateRecursionFocusBy(delta);
    const polarity=polarityRound(focusIndex);
    if(polarity&&delta>0&&polarity.logical===11){closeFocus({acknowledge:true});return;}
    const order=orderedNativePositionIndices();
    if (!order.length) return closeFocus({acknowledge:true});
    const currentIndex=order.indexOf(focusIndex);
    const current=currentIndex>=0 ? currentIndex : 0;
    if (delta>0 && current>=order.length-1) {
      if (surfaceReadingSession) {
        closeFocus({acknowledge:true});
      } else if (configuredPositionCount()===0) drawNextLogical(panel());
      return;
    }
    const logical=Math.max(0,Math.min(order.length-1,current+delta));
    navigateFocusTo(order[logical]);
  }

  function isEmptyItem(item) { return !!item && !item.querySelector('[data-row-card]') && item.classList.contains('card-row-placeholder-item'); }
  async function openShuffleStage(presentation){
    while(presentation){const action=await pickFromDeck(null,null,{shuffleOnly:presentation});if(action?.type!=='again')return action==='done';presentation=optionsBridge()?.shuffle?.(action.input);}
    return false;
  }
  // Transfer concealed artwork from the actual deck or chosen fan positions.
  // One native commit produces all destinations before any simultaneous flights.
  async function dealFromDeck(sources,commit,indices,interaction,method,targetIndex,reduced){
    const transfers=[];
    if(!reduced)for(const source of sources){
      const img=source?.img,rect=img?.getBoundingClientRect();
      if(!rect?.width||!rect.height)continue;
      const width=img.offsetWidth||rect.width,height=img.offsetHeight||rect.height;
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
      const node=document.createElement('img');node.src=img.src;node.alt='';node.setAttribute('aria-hidden','true');
      node.className='relphi-deal-flight';
      node.style.cssText='position:fixed;left:'+(x-width/2)+'px;top:'+(y-height/2)+'px;width:'+width+'px;height:'+height+'px;z-index:2147482000;pointer-events:none;object-fit:contain;transform-origin:center;transform:rotate('+(source.angle||0)+'deg)';
      document.body.append(node);transfers.push({node,x,y,width,height,angle:source.angle||0,rank:source.rank||0});
    }
    let result=false;
    try{
      result=commit(indices,interaction,method,true);
      if(!result)return false;
      await Promise.all(transfers.map(async({node,x,y,width,height,angle,rank})=>{
        const landing=cardAt(targetIndex+rank)?.querySelector('.or-card-art');
        if(!landing)return;
        const end=landing.getBoundingClientRect();
        if(!end.width||!end.height)return;
        const rotation=Number(optionsBridge()?.capture?.()?.rowCardTransforms?.[targetIndex+rank]?.rotation)||0,rad=rotation*Math.PI/180;
        const scale=Math.min(end.width/(Math.abs(Math.cos(rad))*width+Math.abs(Math.sin(rad))*height),end.height/(Math.abs(Math.sin(rad))*width+Math.abs(Math.cos(rad))*height));
        const dx=end.left+end.width/2-x,dy=end.top+end.height/2-y;
        const old=landing.style.visibility;landing.style.visibility='hidden';
        try{await node.animate([{transform:'rotate('+angle+'deg)'},{transform:'translate('+dx+'px,'+dy+'px) rotate('+rotation+'deg) scale('+scale+')'}],{duration:560,fill:'forwards',easing:'cubic-bezier(.25,.15,.22,1)'}).finished;}catch(_){}finally{landing.style.visibility=old;}
      }));
      return result;
    }finally{transfers.forEach(({node})=>node.remove());}
  }
  async function pickFromDeck(commit, targetIndex,{shuffleOnly=null,selection='preferred',landingIndex=targetIndex}={}) {
    closeAttune();
    dismissReadingRecord();
    layoutDeckSpace(panel());
    const interaction=optionsBridge()?.interactionInput?.();
    closeFocus({acknowledge:true,advanceSurface:false});
    if(!shuffleOnly&&!optionsBridge()?.deckPrepared?.()&&selection!=='preferred')optionsBridge()?.acceptDeck?.();
    if(!shuffleOnly&&!optionsBridge()?.deckPrepared?.()){
      const choice=await new Promise(resolve=>{
        const stage=createFeltPrompt(panel(),'Prepare your deck','Shuffle or preserve the current order.','<button type="button" data-prepare="shuffle" class="primary">Shuffle</button><button type="button" data-prepare="use">Use as is</button><button type="button" data-prepare="cancel">Cancel</button>',{deckPreparation:true});
        if(!stage){resolve(null);return;}
        stage.querySelectorAll('[data-prepare]').forEach(button=>button.onclick=()=>{stage.remove();resolve(button.dataset.prepare);});stage.querySelector('[data-prepare="shuffle"]').focus();
      });
      if(choice==='shuffle'){if(!await openShuffleStage(optionsBridge()?.shuffle?.(interaction)))return false;}
      else if(choice!=='use')return false;
      optionsBridge()?.acceptDeck?.();
    }
    const snap=currentSnapshot()||{},prefs=drawUIPrefs();
    const top=!shuffleOnly&&(selection==='top'||snap.rowAllowRepeats||(selection==='preferred'&&!prefs.fan));
    const reduced=!prefs.animations||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(top)return dealFromDeck([{img:panel()?.querySelector('.relphi-deck-control #drawRandomRowCard img')}],commit,0,interaction,'top',landingIndex,reduced);
    const presentation=shuffleOnly||optionsBridge()?.fanPresentation?.(interaction,targetIndex);
    const count=presentation?.count||0,limit=shuffleOnly?0:presentation?.limit||0;
    if(!count||(!shuffleOnly&&!limit))return false;
    const multi=!shuffleOnly;
    const chosen=[];
    return new Promise(resolve=>{
      const dialog=document.createElement('section');
      dialog.className='relphi-deck-fan-dialog';dialog.dataset.deckStage=shuffleOnly?'shuffle':'fan';
      dialog.innerHTML='<h2 data-fan-title>Choose a card</h2><p data-fan-instruction>Select any face-down card from the fan.</p><div data-deck-fan></div><div class="relphi-fan-footer"><span aria-live="polite">'+count+' cards available</span><button type="button" data-fan-cancel>Cancel</button></div>';
      const fan=dialog.querySelector('[data-deck-fan]');
      const footer=dialog.querySelector('[data-fan-cancel]').parentElement;
      const confirm=document.createElement('button');confirm.type='button';confirm.className='primary';confirm.textContent='Deal';confirm.disabled=true;confirm.hidden=!multi;if(!shuffleOnly)footer.append(confirm);
      if(shuffleOnly){const done=footer.querySelector('[data-fan-cancel]');done.textContent='Done';done.disabled=true;done.setAttribute('aria-label','Finish shuffling');}
      const selectedLabel=footer.querySelector('[aria-live]');
      if(multi&&selection==='preferred'){
        const preference=document.createElement('label');preference.className='relphi-fan-preference';
        preference.innerHTML='<input type="checkbox" data-fan-show-next checked><span>Show next time</span>';
        const checkbox=preference.querySelector('input');
        let notice=null;
        checkbox.onchange=()=>{
          writeDrawUIPrefs({...drawUIPrefs(),fan:checkbox.checked});
          if(freeSettingsSession?.uiPrefs)freeSettingsSession.uiPrefs.fan=checkbox.checked;
          if(!checkbox.checked){notice=showBoardToast('Re-enable in Settings.',{title:'Fan Picker',duration:5000});if(notice)notice.dataset.fanPickerNotice='';}
          else notice?.remove();
        };
        footer.insertBefore(preference,footer.querySelector('[data-fan-cancel]'));
      }
      const reduce=reduced;
      let shuffleSpeed=prefs.shuffleSpeed;
      let changePlaybackRate=null;
      if(shuffleOnly||(!top&&presentation.shuffled)){
        const speed=document.createElement('label');speed.className='relphi-shuffle-speed';
        speed.innerHTML='<span>Speed</span><input class="relphi-range" type="range" aria-label="Shuffle speed" min="0.5" max="4" step="0.25"><output></output>';
        const slider=speed.querySelector('input'),value=speed.querySelector('output');
        const showSpeed=()=>{value.textContent=shuffleSpeed+'×';slider.setAttribute('aria-valuetext',shuffleSpeed+' times speed');};
        slider.value=String(shuffleSpeed);showSpeed();
        // Native range owns the thumb throughout a drag. Do not write its
        // value back or serialize preferences on every pointer movement.
        slider.oninput=()=>{const next=normalizeShuffleSpeed(Number(slider.value));if(next!==shuffleSpeed){changePlaybackRate?.(next);shuffleSpeed=next;}showSpeed();};
        slider.onchange=()=>writeDrawUIPrefs({...drawUIPrefs(),shuffleSpeed});
        footer.insertBefore(speed,footer.querySelector('[data-fan-cancel]'));
      }
      const workspace=panel()?.querySelector('.card-row-workspace');
      if(!workspace){resolve(false);return;}
      workspace.append(dialog);
      const fitMotion=syncDeckSpace(panel(),true);
      // Fit one shared, large card geometry to the usable felt, including the lifted edge.
      const stageW=fan.clientWidth,stageH=fan.clientHeight;
      const cardH=Math.max(1,Math.min(stageH*.70,stageW*.52)),cardW=cardH*.58;
      const maxAngle=Math.min(48,Math.max(18,18+(stageW/Math.max(1,stageH)-1)*35));
      const edge=maxAngle*Math.PI/180,lift=cardH*.17;
      const edgeWidth=cardW/2*Math.cos(edge)+(cardH/2+lift)*Math.sin(edge)+12;
      const radius=Math.max(0,(stageW/2-edgeWidth)/Math.sin(edge));
      const pose=(x=0,y=0,z=0,roll=0,yaw=0,pitch=0,scale=1)=>'perspective(900px) translate3d('+x+'px,'+y+'px,'+z+'px) rotateZ('+roll+'deg) rotateY('+yaw+'deg) rotateX('+pitch+'deg) scale('+scale+')';
      const stack=pose();
      let finished=false;
      const buttons=[];
      let ready=false, highlighted=-1, gesture=null;
      // Lift the art, not the interactive hit surface. Moving the button
      // itself on hover makes the next pointer event target a different card.
      const paintSelection=(entry,i)=>{
        const rank=chosen.indexOf(i),hover=highlighted===i,raised=rank>=0||hover,img=entry.button.firstElementChild;
        if(multi)entry.button.setAttribute('aria-pressed',String(rank>=0));
        img.style.translate=raised?'0 '+(-lift)+'px':'';
        img.style.filter=hover?'brightness(1.12)':'';
        img.style.outline=raised?'2px solid #f5d99b':'';
        entry.marker.hidden=rank<0;entry.marker.textContent=rank<0?'':String(rank+1);
        entry.marker.style.translate=raised?'0 '+(-lift)+'px':'';
      };
      const updateReferent=()=>{if(configuredPositionCount()){const index=targetIndex+chosen.length;title.textContent=chosen.length>=limit?'Ready to deal':positionLabel(index);instruction.textContent=polarityRound(targetIndex)?polarityHeading(polarityRound(targetIndex))+' · Select a card for each referent.':'Attune to the displayed referent, then select its card.';}};
      const updateSelection=()=>{
        buttons.forEach(paintSelection);
        selectedLabel.textContent=chosen.length+' selected · '+count+' available';confirm.disabled=!chosen.length;updateReferent();
      };
      const highlight=index=>{
        if(!ready||finished||dialog.dataset.picking||highlighted===index)return;
        const prior=highlighted;highlighted=index;
        if(prior>=0)paintSelection(buttons[prior],prior);
        if(index>=0)paintSelection(buttons[index],index);
      };
      const indexAt=(x,y)=>{const hit=document.elementFromPoint(x,y)?.closest('[data-fan-index]');return hit&&fan.contains(hit)?Number(hit.dataset.fanIndex):-1;};
      const title=dialog.querySelector('[data-fan-title]'),instruction=dialog.querySelector('[data-fan-instruction]');
      const animate=async(el,frames,options)=>{try{await el.animate(frames,options).finished;}catch(_){}};
      const finish=result=>{if(finished)return;finished=true;if(shuffleOnly)repeatRiffle=null;dialog.remove();const settled=syncDeckSpace(panel(),true);syncCardConsultation();ensureBoardChrome(panel());Promise.resolve(settled).then(()=>resolve(result));};
      dialog.addEventListener('cancel',event=>{event.preventDefault();if(!dialog.dataset.picking)finish(null);});
      dialog.querySelector('[data-fan-cancel]').onclick=()=>finish(shuffleOnly?'done':null);
      for(let i=0;i<count;i++){
        const button=document.createElement('button');
        const t=count===1?0:i/(count-1)*2-1;
        const angle=t*maxAngle,rad=angle*Math.PI/180;
        const yaw=-t*15,depth=(1-Math.abs(t))*6;
        const x=radius*Math.sin(rad),y=cardH*.12*(1-Math.cos(rad))/(1-Math.cos(edge));
        const final=pose(x,y,depth,angle,yaw),outward=pose(x+lift*Math.sin(rad),y-lift*Math.cos(rad),depth+6,angle,yaw);
        button.type='button';button.dataset.fanIndex=String(i);
        button.setAttribute('aria-label','Choose card '+(i+1)+' of '+count);
        if(multi)button.setAttribute('aria-pressed','false');
        button.style.cssText='position:absolute;left:calc(50% - '+cardW/2+'px);top:calc(50% - '+cardH/2+'px);width:'+cardW+'px;height:'+cardH+'px;padding:0;border:0;background:transparent;transform-origin:center;cursor:pointer;touch-action:none';
        const img=document.createElement('img');img.src=optionsBridge().cardBackPath();img.alt='';img.draggable=false;img.style.cssText='display:block;width:100%;height:100%;border-radius:4px;box-shadow:0 2px 5px #0006;pointer-events:none;transition:transform 100ms ease,filter 100ms ease';
        const marker=document.createElement('span');marker.hidden=true;marker.style.cssText='position:absolute;top:4px;left:4px;border-radius:50%;min-width:20px;padding:2px 4px;background:#f5d99b;color:#321d19;font-weight:bold;pointer-events:none';
        button.append(img,marker);fan.append(button);
        button.style.transform=shuffleOnly||(!reduce&&count>1)?stack:final;
        if(shuffleOnly){button.setAttribute('aria-hidden','true');button.tabIndex=-1;}
        buttons.push({button,marker,final,outward,x,y,angle,rad,yaw,depth});
        button.disabled=!!shuffleOnly||(!reduce&&count>1);
        button.onfocus=()=>highlight(i);
        button.onblur=()=>highlight(-1);
        button.onclick=()=>{if(shuffleOnly||!ready||finished||dialog.dataset.picking)return;const at=chosen.indexOf(i);if(at>=0)chosen.splice(at,1);else if(chosen.length<limit)chosen.push(i);updateSelection();};
      }
      const selectionInstruction=()=>configuredPositionCount()?'Select up to '+limit+' cards for the next compatible positions, then Deal face down.':'Select up to '+limit+' cards, then Deal face down.';
      confirm.onclick=async()=>{
        if(shuffleOnly||!ready||finished||!chosen.length||dialog.dataset.picking)return;
        dialog.dataset.picking='true';confirm.disabled=true;dialog.querySelector('[data-fan-cancel]').disabled=true;
        const picks=chosen.slice();
        const sources=picks.map((i,rank)=>({img:buttons[i].button.firstElementChild,angle:buttons[i].angle,rank}));
        let result=false;
        try{
          result=await dealFromDeck(sources,(...args)=>{dialog.style.visibility='hidden';return commit(...args);},picks,interaction,'fan',landingIndex,reduce);
        }finally{finish(result);}
      };
      if(multi){title.textContent='Choose cards';instruction.textContent=selectionInstruction();}if(!shuffleOnly)updateReferent();
      const finishShuffleAnimation=()=>{ready=true;title.textContent='Deck shuffled';instruction.textContent='Click Shuffle or tap the deck to riffle again, or choose Done.';const riffles=currentSnapshot()?.rowShuffleCount||0;selectedLabel.textContent=riffles+' of 22 riffles';const done=footer.querySelector('[data-fan-cancel]');done.disabled=false;if(riffles<22){repeatRiffle=()=>{if(ready&&!finished)finish({type:'again',input:optionsBridge()?.interactionInput?.()});};const top=buttons[buttons.length-1]?.button;if(top){top.disabled=false;top.removeAttribute('aria-hidden');top.tabIndex=0;top.setAttribute('aria-label','Riffle the deck again');top.onclick=repeatRiffle;}}ensureBoardChrome(panel());};
      fan.style.touchAction='none';
      fan.onpointermove=event=>{if(shuffleOnly||!ready||dialog.dataset.picking)return;highlight(indexAt(event.clientX,event.clientY));};
      fan.onpointerleave=()=>{if(!gesture)highlight(-1);};
      fan.onpointerdown=event=>{if(shuffleOnly||!ready||event.pointerType==='mouse'||dialog.dataset.picking)return;gesture=event.pointerId;fan.setPointerCapture(event.pointerId);highlight(indexAt(event.clientX,event.clientY));event.preventDefault();};
      fan.onpointerup=event=>{if(gesture!==event.pointerId)return;const index=indexAt(event.clientX,event.clientY);gesture=null;if(fan.hasPointerCapture(event.pointerId))fan.releasePointerCapture(event.pointerId);if(index>=0)buttons[index].button.click();else highlight(-1);};
      fan.onpointercancel=()=>{gesture=null;highlight(-1);};
      syncCardConsultation();
      dialog.querySelector('[data-fan-cancel]').focus();
      if(!reduce&&count>1&&buttons[0].button.animate){
        (async()=>{
          await fitMotion;if(finished)return;
          if(presentation.shuffled){
          title.textContent='Riffle shuffle';instruction.textContent='Dividing and interleaving the deck';
          // The audited order remains authoritative. A single transient
          // canvas presents those same face-down cards from split to rest.
          // The same audited riffle bends across whichever edge meets the
          // other packet. No reversals: portrait cards, long edges inward.
          // Reversals: opposing quarter-turns, short edges inward.
          const horizontal=presentation.reversals;
          const riffleWidth=horizontal?cardW:cardH,riffleLength=horizontal?cardH:cardW;
          const rasterRoll=horizontal?0:90;
          const offset=Math.min(riffleLength*.52,Math.max(riffleLength*.25,(stageW-riffleLength)/2));
          const split=buttons.map((entry,rank)=>{
            const source=presentation.order[rank],sourceSide=source<presentation.cut?-1:1;
            const rot=presentation.rotation,rotated=!!(rot&&source>=rot.offset&&source<rot.offset+rot.length);
            // With reversals, position the turned packets with their upper short edges outward.
            // Spatial placement is independent of their audited source order.
            const side=horizontal?(rotated?1:-1):sourceSide;
            return {entry,rank,side,sourceSide,source,rotated};
          });
          const back=buttons[0].button.firstElementChild;
          try{await back.decode();}catch(_){}
          if(finished)return;
          const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          if(ctx&&back.naturalWidth){
            const dpr=Math.min(2,window.devicePixelRatio||1,Math.sqrt(800000/Math.max(1,stageW*stageH)));
            canvas.width=Math.max(1,Math.round(stageW*dpr));canvas.height=Math.max(1,Math.round(stageH*dpr));
            canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
            canvas.setAttribute('aria-hidden','true');canvas.dataset.flexibleShuffle='true';
            // Cache the textured bends at modest raster resolution. The frame
            // loop now blits each card once rather than writing 936 transforms
            // and causing style/layout/paint work on every browser frame.
            const segments=24,levels=40,peak=1.30,joinLevel=6,joined=peak*joinLevel/levels;
            const pad=riffleLength*.32,spriteW=riffleWidth+2*pad,spriteH=riffleLength+2*pad;
            const raster=Math.min(dpr,300/cardH),cache=new Map();
            const clamp01=t=>Math.max(0,Math.min(1,t));
            // Separate physical timing curves, all with zero endpoint velocity.
            // Smootherstep also has zero endpoint acceleration, for the hands
            // taking up and setting down the deck without a mechanical stop.
            const deliberate=t=>{t=clamp01(t);return t*t*t*(10+t*(-15+6*t));};
            const load=t=>{t=clamp01(t);return t*t*t*(4-3*t);};
            // Stored tension releases quickly, then dissipates toward rest.
            const spring=t=>{t=clamp01(t);return 1-Math.pow(1-t,4)*(1+4*t);};
            const mix=(a,b,t)=>a+(b-a)*t;
            const hand=card=>card.rotated?-1:1;
            const angle=card=>horizontal?(card.rotated?90:-90):0;
            const key=(kind,h,tip,level)=>kind+':'+h+':'+tip+':'+level;
            // Rasterize the whole selected back once before slicing it. SVG
            // source-rectangle behavior otherwise varies with intrinsic size.
            const flatSurface=document.createElement('canvas');
            flatSurface.width=Math.ceil(riffleWidth*raster);flatSurface.height=Math.ceil(riffleLength*raster);
            const flatCtx=flatSurface.getContext('2d');flatCtx.scale(raster,raster);
            flatCtx.beginPath();flatCtx.roundRect(0,0,riffleWidth,riffleLength,4);flatCtx.clip();
            flatCtx.translate(riffleWidth/2,riffleLength/2);flatCtx.rotate(rasterRoll*Math.PI/180);
            flatCtx.drawImage(back,-cardW/2,-cardH/2,cardW,cardH);
            const sprite=(kind,h,tip,level)=>{
              const id=key(kind,h,tip,level);
              if(cache.has(id))return cache.get(id);
              const surface=document.createElement('canvas');
              surface.width=Math.ceil(spriteW*raster);surface.height=Math.ceil(spriteH*raster);
              const g=surface.getContext('2d');g.scale(raster,raster);g.translate(pad,pad);
              const q=level/levels;
              // The inward edge rises during the riffle. At q=1
              // the flex is exactly the shallow bow that starts the bridge.
              const bend=kind==='riffle'?joined*deliberate(q):peak*q,k=2*bend;
              const lift=kind==='riffle'?riffleLength*.23*Math.sin(Math.PI*q):0;
              const width=1-.24*bend/peak;
              const point=u=>{
                const arc=k<.00001?0:riffleLength*.95*(Math.cos(k*u)-Math.cos(k*.5))/k;
                const y=k<.00001?riffleLength*(u+.5):riffleLength*(.5+Math.sin(k*u)/k);
                const inner=(1+tip*2*u)/2;
                return [h*(arc+lift*inner*inner),y];
              };
              const step=riffleLength/segments,sourceStep=flatSurface.height/segments;
              let a=point(-.5);
              for(let j=0;j<segments;j++){
                const b=point((j+1)/segments-.5),overlap=j===segments-1?0:.55;
                g.save();g.transform(width,0,(b[0]-a[0])/step,(b[1]-a[1])/step,a[0]+riffleWidth*(1-width)/2,a[1]);
                g.drawImage(flatSurface,0,j*sourceStep,flatSurface.width,sourceStep*(1+overlap/step),0,0,riffleWidth,step+overlap);
                g.fillStyle='rgba(220,205,180,.55)';g.fillRect(0,0,.7,step+overlap);g.fillRect(riffleWidth-.7,0,.7,step+overlap);
                g.restore();a=b;
              }
              cache.set(id,surface);return surface;
            };
            // Prepare the curvature samples before moving the cards, yielding
            // between small batches so even mobile input remains responsive.
            const jobs=[];
            const variants=new Set(split.map(card=>hand(card)+':'+(-card.side*hand(card))));
            for(const variant of variants){
              const [h,tip]=variant.split(':').map(Number);
              for(let i=1;i<levels;i++)jobs.push(['riffle',h,tip,i]);
            }
            for(const h of new Set(split.map(hand)))for(let i=1;i<=levels;i++)jobs.push(['bridge',h,0,i]);
            await new Promise(resolve=>{
              let i=0;const prepare=()=>{
                const until=performance.now()+5;
                do{if(finished||!dialog.isConnected){resolve();return;}sprite(...jobs[i++]);}while(i<jobs.length&&performance.now()<until);
                if(i<jobs.length)requestAnimationFrame(prepare);else resolve();
              };requestAnimationFrame(prepare);
            });
            if(finished)return;
            fan.append(canvas);buttons.forEach(({button})=>{button.style.visibility='hidden';});
            // Only visible representative layers need painting: most card
            // surfaces are entirely occluded within each packet. Preserve the
            // first/last ranks of each packet and their audited interleave.
            const visible=new Set();
            for(const side of [-1,1]){
              const packet=split.filter(card=>card.side===side),n=Math.min(12,packet.length);
              // Lower cards project farther out; the interleaved upper layers
              // leave their corners visible rather than masking a whole packet.
              packet.forEach((card,i)=>{
                const p=i/Math.max(1,packet.length-1);
                card.insertion=clamp01(p+.035*Math.sin(Math.PI*p)*Math.sin(i*2.39996));
              });
              for(let i=0;i<n;i++)visible.add(packet[Math.round(i*(packet.length-1)/Math.max(1,n-1))]);
            }
            const visibleCards=split.filter(card=>visible.has(card));
            let centers=[];
            const flat=(card,x,y,roll,pitch=1,depth=0)=>paint(card,x,y,roll,'bridge',0,pitch,depth);
            function paint(card,x,y,roll,kind,amount,pitch=1,depth=0){
              centers.push({side:card.side,x,y});
              const h=hand(card),tip=-card.side*h;
              let level=Math.round(Math.max(0,Math.min(1,amount))*levels);
              if(kind==='riffle'&&level===levels){kind='bridge';level=joinLevel;}
              ctx.save();ctx.translate(stageW/2+x,stageH/2+y+depth);ctx.scale(1,pitch);ctx.rotate((roll-rasterRoll)*Math.PI/180);
              if(level===0){
                ctx.drawImage(flatSurface,-riffleWidth/2,-riffleLength/2,riffleWidth,riffleLength);
              }else{
                const surface=cache.get(key(kind,h,kind==='riffle'?tip:0,level));
                ctx.drawImage(surface,-riffleWidth/2-pad,-riffleLength/2-pad,spriteW,spriteH);
              }
              ctx.restore();
            }
            // With reversals, separation establishes the opposed orientations.
            // Without reversals neither packet needs to turn at all.
            const splitTime=780,flexTime=380,riffleSpan=1020,releaseTime=480;
            const riffleStart=splitTime,riffleEnd=riffleStart+flexTime+riffleSpan+releaseTime;
            const bridgeRise=800,bridgeSpan=720,bridgeRelease=780;
            const bridgeEnd=riffleEnd+bridgeRise+bridgeSpan+bridgeRelease,settleTime=horizontal?820:0,settleEnd=bridgeEnd+settleTime;
            const tapLift=420,tapStrike=240,tapBounce=280,tapEnd=settleEnd+tapLift+tapStrike+tapBounce;
            const setDownTime=650,total=tapEnd+setDownTime;
            const layer=card=>card.rank/Math.max(1,count-1);
            const packetY=card=>-riffleLength*.055*(card.sourceSide<0?card.source/Math.max(1,presentation.cut-1):(card.source-presentation.cut)/Math.max(1,count-presentation.cut-1));
            // Insertion varies from a small 10% overlap to at most half a
            // card. Transverse staggering exposes more individual corners.
            // This geometry is presentation only, never a new random draw.
            const joinedX=card=>card.side*riffleLength*(1-mix(.10,.50,card.insertion))/2;
            const joinedY=card=>riffleLength*(-.085*layer(card)+.024*Math.sin(card.rank*2.39996));
            const residual=.24;
            const finalTurn=-angle(split[count-1]); // the visible top finishes upright
            // Rotate the entire loose packet, then tip it onto its short edge.
            // The contact point stays fixed on the felt as the squared deck
            // is lowered; pitch is a projection of the same cards, not a
            // second stack or a new shuffle.
            const gathered=(card,turn,loose,pitch,contact)=>{
              const rad=turn*Math.PI/180,dx=joinedX(card)*residual*loose,dy=joinedY(card)*residual*loose;
              const x=dx*Math.cos(rad)-dy*Math.sin(rad);
              const y=(dx*Math.sin(rad)+dy*Math.cos(rad))*pitch+contact-cardH*pitch/2;
              const thickness=-(1-layer(card))*cardH*.035*(1-pitch);
              flat(card,x,y,angle(card)+turn,pitch,thickness);
            };
            let phase='';
            const setPhase=name=>{
              if(name===phase)return;phase=name;canvas.dataset.shufflePhase=name;
              title.textContent=name==='bridge'||name==='cascade'?'Bridge':name==='settle'||name==='tap'?'Squaring the deck':name==='set-down'?'Setting the deck down':'Riffle shuffle';
              instruction.textContent=name==='riffle'?'Flexing and releasing the inward edges':name==='bridge'?'Arching the interleaved deck':name==='cascade'?'Releasing the arch and gathering the cards':name==='settle'?'Turning the loosely gathered deck':name==='tap'?'Tapping the short edge on the felt':name==='set-down'?'Lowering the squared deck to rest':'Dividing and orienting the packets';
            };
            const render=t=>{
              ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,stageW,stageH);
              centers=[];
              let phaseBend=0,phaseRoll=0,phasePitch=1,phaseContact=.5*cardH;
              if(t<splitTime){
                setPhase('split');const q=deliberate(t/splitTime);phaseRoll=angle(split[count-1])*q;
                for(const card of visibleCards)flat(card,card.side*offset*q,packetY(card)*q,angle(card)*q);
              }else if(t<riffleEnd){
                setPhase('riffle');const local=t-riffleStart;phaseRoll=angle(split[count-1]);
                for(const card of visibleCards){
                  const pre=.5*load(local/flexTime);
                  const released=spring((local-flexTime-layer(card)*riffleSpan)/releaseTime);
                  const q=mix(pre,1,released);
                  phaseBend=Math.max(phaseBend,q);
                  paint(card,mix(card.side*offset,joinedX(card),released),mix(packetY(card),joinedY(card),released),angle(card),'riffle',q);
                }
              }else if(t<bridgeEnd){
                const local=t-riffleEnd,rise=load(local/bridgeRise);
                setPhase(local<bridgeRise?'bridge':'cascade');phaseRoll=angle(split[count-1]);
                for(const card of visibleCards){
                  const released=spring((local-bridgeRise-layer(card)*bridgeSpan)/bridgeRelease);
                  const bend=mix(joined,peak,rise)*(1-released);
                  phaseBend=Math.max(phaseBend,bend/peak);
                  // The bridge corrects most of the insertion differences,
                  // but does not prematurely square the pack.
                  const remaining=mix(1,residual,released);
                  paint(card,joinedX(card)*remaining,joinedY(card)*remaining,angle(card),'bridge',bend/peak);
                }
              }else if(t<settleEnd){
                setPhase('settle');const q=deliberate((t-bridgeEnd)/settleTime),turn=finalTurn*q;
                phaseRoll=angle(split[count-1])+turn;
                for(const card of visibleCards)gathered(card,turn,1,1,phaseContact);
              }else if(t<tapEnd){
                setPhase('tap');const local=t-settleEnd;
                let loose=1;
                if(local<tapLift){
                  const q=deliberate(local/tapLift);
                  phasePitch=mix(1,.22,q);phaseContact=cardH*(.5-.13*q);
                }else if(local<tapLift+tapStrike){
                  const q=clamp01((local-tapLift)/tapStrike);
                  phasePitch=.22;phaseContact=cardH*(.5-.13*(1-q*q));
                  // Square only on the final approach to the contact plane.
                  loose=1-deliberate((q-.82)/.18);
                }else{
                  const q=clamp01((local-tapLift-tapStrike)/tapBounce);
                  phasePitch=.22;phaseContact=cardH*(.5-.027*Math.sin(Math.PI*q)*(1-q));
                  loose=0;
                }
                for(const card of visibleCards)gathered(card,finalTurn,loose,phasePitch,phaseContact);
              }else{
                setPhase('set-down');const q=deliberate((t-tapEnd)/setDownTime);
                phasePitch=mix(.22,1,q);
                for(const card of visibleCards)gathered(card,finalTurn,0,phasePitch,phaseContact);
              }
              // Observe actual painted center geometry for browser acceptance;
              // thickness is a visual projection, not loose card alignment.
              const xs=centers.map(p=>p.x),ys=centers.map(p=>p.y);
              canvas.dataset.shuffleSpread=(Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))/riffleLength).toFixed(4);
              const left=centers.filter(p=>p.side<0).map(p=>p.x),right=centers.filter(p=>p.side>0).map(p=>p.x);
              if(left.length&&right.length){
                canvas.dataset.shuffleMinOverlap=(1-(Math.max(...right)-Math.min(...left))/riffleLength).toFixed(4);
                canvas.dataset.shuffleMaxOverlap=(1-(Math.min(...right)-Math.max(...left))/riffleLength).toFixed(4);
              }
              canvas.dataset.shufflePitch=phasePitch.toFixed(4);
              canvas.dataset.shuffleContact=(phaseContact/cardH).toFixed(4);
              canvas.dataset.shuffleBend=phaseBend.toFixed(3);
              canvas.dataset.shuffleRoll=phaseRoll.toFixed(2);
              if(phase==='split'){
                const q=deliberate(t/splitTime);
                canvas.dataset.leftPacketRoll=(angle(split.find(card=>card.side<0))*q).toFixed(2);
                canvas.dataset.rightPacketRoll=(angle(split.find(card=>card.side>0))*q).toFixed(2);
              }
            };
            try{
              render(0);
              await new Promise(resolve=>{
                let last=null,elapsed=0;
                // Integrate the playback clock rather than multiplying total
                // wall time, which would jump the pose when the slider moves.
                const advance=now=>{if(last!==null){elapsed=Math.min(total,elapsed+Math.max(0,now-last)*shuffleSpeed);last=Math.max(last,now);}else last=now;};
                changePlaybackRate=()=>{if(last!==null)advance(performance.now());};
                const frame=now=>{
                  if(finished||!dialog.isConnected){resolve();return;}
                  advance(now);render(elapsed);
                  canvas.dataset.shuffleTime=elapsed.toFixed(2);
                  if(elapsed<total)requestAnimationFrame(frame);else resolve();
                };requestAnimationFrame(frame);
              });
            }finally{
              // Last painted top card is exactly the native upright stack.
              buttons.forEach(({button})=>{button.style.transform=stack;button.style.visibility='';});
              changePlaybackRate=null;canvas.remove();cache.clear();
            }
            if(finished)return;
          }
          }
          if(shuffleOnly){buttons.forEach(({button})=>{button.getAnimations().forEach(a=>a.cancel());button.style.transform=stack;});finishShuffleAnimation();return;}
          title.textContent=multi?'Choose cards':'Choose a card';instruction.textContent=multi?selectionInstruction():'Select any face-down card from the fan.';updateReferent();
          await Promise.all(buttons.map(({button,final},i)=>{
            button.style.transform=final;
            return animate(button,[{transform:stack},{transform:final}],{duration:520,delay:i*3,fill:'forwards',easing:'cubic-bezier(.2,.7,.2,1)'});
          }));
          if(!finished){ready=true;buttons.forEach(({button})=>{button.getAnimations().forEach(a=>a.cancel());button.style.transition='transform 140ms ease';button.disabled=false;});}
        })();
      }else if(shuffleOnly){finishShuffleAnimation();}else{ready=true;buttons.forEach(({button})=>{button.disabled=false;});}
    });
  }
  async function drawInto(item, suppliedIndex,selection='preferred') {
    const root=panel();
    if (!root || !canDraw() || activeDraw || !isEmptyItem(item) || currentPrefabState().designMode) return;
    const draw=root.querySelector('#drawRandomRowCard');
    if (!draw || draw.disabled) return;
    const targetIndex=Number.isInteger(suppliedIndex)?suppliedIndex:Number(item.dataset.rowIndex);
    const drawnIndex=currentCardCount(root);
    if (!Number.isInteger(targetIndex)||targetIndex<0) return;
    const snap=optionsBridge()?.capture?.();const meta=snap?.rowPositionMeta?.[targetIndex] || snap?.rowActiveLayout?.positions?.[targetIndex] || {};
    if(snap){
      if(meta.allowReversals!==undefined)snap.rowAllowReversals=meta.allowReversals!==false;
      if(meta.allowRepeats!==undefined)snap.rowAllowRepeats=!!meta.allowRepeats;
      if(String(meta.drawScope||'')==='tags'){
        snap.rowSelectedTags=Array.isArray(meta.keywordTags)?meta.keywordTags.slice():[];
        snap.rowTagMatchMode=meta.keywordMatchMode==='all'?'all':'any';
      }else{
        snap.rowSelectedTags=[];
        snap.rowTagMatchMode='any';
      }
      optionsBridge()?.restore?.(snap);
    }
    activeDraw=true;
    try {
      const committed=await pickFromDeck((picked,input,method,faceDown)=>{
        if(!canDraw()||!optionsBridge()?.draw?.(picked,input,method,{targetIndex,faceDown}))return false;
        if(targetIndex!==drawnIndex)prefabBridge()?.swapPositionSlots?.(drawnIndex,targetIndex);
        zoomExtents();return true;
      },targetIndex,{selection,landingIndex:drawnIndex});
      if(!committed)return;
    }finally{activeDraw=false;ensureBoardChrome(panel());}
  }
  function nextUndrawnNativeIndex(root=panel()) {
    return orderedNativePositionIndices().find(index=>!cardAt(index,root) && isEmptyItem(focusItem(index,root))) ?? null;
  }
  function drawReferent(index,root=panel(),selection='preferred'){
    if(!root)return false;
    const snap=currentSnapshot()||{},meta=snap.rowPositionMeta?.[index]||snap.rowActiveLayout?.positions?.[index]||{};
    if(polarityRound(index)&&nextUndrawnNativeIndex(root)!==index)return false;
    if(!craftedReadingActive()&&freeDrawMethod==='physical')return openAttune(index,true,selection);
    if((selection==='preferred'&&craftedReadingActive())||surfaceReadingSession||recursionActive()||meta.cardSource==='physical'||String(meta.linkTo??'')!=='')return openAttune(index,false,selection);
    return drawInto(focusItem(index,root),index,selection);
  }
  async function drawNextLogical(root=panel(),selection='preferred') {
    if (!root || !canDraw() || activeDraw || openingKeyActive()) return;
    if (recursionActive()) {
      const session=ensureRecursionSession();
      const next=recursionNextCardIndex(session?.level||1);
      if (next!=null) { openAttune(next,false,selection); return; }
      if (session?.level<recursionDepthCount() && recursionTriadComplete(session.level)) {
        const last=recursionTriadIndices(session.level).slice(-1)[0];
        if (Number.isInteger(last) && cardAt(last)) {
          openFocus(last);
          setTimeout(()=>openRecursionPortal(session.level),0);
        }
      }
      return;
    }
    const next=nextUndrawnNativeIndex(root);
    if (next!=null) { drawReferent(next,root,selection); return; }
    if (configuredPositionCount()>0) {
      if(surfaceReadingSession)maybeGenerateSurfaceFollowups(root);
      return;
    }
    if(!craftedReadingActive()&&freeDrawMethod==='physical'){openAttune(currentCardCount(root),true);return;}
    const draw=root.querySelector('#drawRandomRowCard');
    if (!draw || draw.disabled) return;
    const target=currentCardCount(root);
    activeDraw=true;
    try{const committed=await pickFromDeck((picked,input,method,faceDown)=>{if(!canDraw()||!optionsBridge()?.draw?.(picked,input,method,{targetIndex:target,faceDown}))return false;zoomExtents();return true;},target,{selection});if(!committed)return;}finally{activeDraw=false;ensureBoardChrome(panel());}
  }

  function installLockedLayoutPointerGuards(root) {
    syncTransformLocks(root);
    root.querySelectorAll('.card-row-board>.card-row-item[data-row-index]>.card-row-drop-card,.card-row-board>.card-row-item[data-row-index]>.card-row-card-wrap').forEach(surface => {
      if (surface.dataset.relphiLockedPointerGuard==='true') return;
      surface.dataset.relphiLockedPointerGuard='true';
      surface.addEventListener('pointerdown', event => {
        if (event.target.closest('button,input,textarea,select,label,[contenteditable="true"],[data-row-transform-handle]')) return;
        const state=currentPrefabState();
        if (state.locked && !state.designMode) { event.stopPropagation(); return; }
        if (!transformLocks().drag && !event.target.closest('[data-row-transform-handle]')) event.stopPropagation();
      });
    });
  }

  function ensureGlobalBoardActions(root) {
    return ensureBoardChrome(root);
  }



  function markSemanticPositions(root) {
    const snap=currentSnapshot() || {};
    root.querySelectorAll('.card-row-board>.card-row-item[data-row-index]').forEach(item=>{
      const index=Number(item.dataset.rowIndex);
      if (!Number.isInteger(index)) return;
      const id=positionIdAt(index,snap);
      if (id) item.dataset.relphiPositionId=id;
      else delete item.dataset.relphiPositionId;
    });
  }
  function updateLayoutClasses(root) {
    const layout=currentPrefabState().activeLayout || {};
    const id=layout.id || '';
    const isCeltic=id==='celtic-cross-10' || layout.basedOn==='celtic-cross-10';
    root.classList.toggle('relphi-celtic-cross',isCeltic);
    root.classList.toggle('relphi-six-polarities',[POLARITIES_ID,HOUSE_AXES_ID].includes(id)||[POLARITIES_ID,HOUSE_AXES_ID].includes(layout.basedOn));
    root.classList.toggle('relphi-recursion-layout',!!recursionLayout());
    const snap=isCeltic?currentSnapshot():null;
    const acknowledged=!!snap?.rowPositionMeta?.some?.(meta=>meta?.celticCrossAcknowledged);
    root.classList.toggle('relphi-celtic-crossed',isCeltic&&acknowledged);
  }

  function enhance(root = panel()) {
    if (!root) return;
    if (!initialized) initialized=true;
    boardOpen=true;
    setBoardMode(root,settingsOpen&&settingsMode==='crafted'?'referents':(craftedReadingActive()||boardHasCraftedStructure(root))?'crafted':'board');
    root.hidden=false;
    root.removeAttribute('hidden');
    if (migrateLegacyDenseAutoLayout(root)) { requestAnimationFrame(()=>enhance(root)); return; }
    root.classList.toggle('relphi-hide-position-stickers',!showPositionStickers);
    markSemanticPositions(root);
    updateLayoutClasses(root);
    installRecursionBoard(root);
    ensureBoardChrome(root);
    installPermanentControls(root);
    installBespokeContinuation(root);
    syncDeckSpace(root);
    syncZoomToolbarVisibility(root);
    installPinchZoom(root);
    installReadingTextArea(root);
    installExportArea(root);
    installLockedLayoutPointerGuards(root);
    if(settingsOpen)renderBoardSettings(root);
    else {
      root.querySelector('.relphi-reading-options-drawer')?.remove();
      root.querySelector('.relphi-free-settings')?.remove();
      ensureBoardChrome(root);
    }
    if (recursionActive()) {
      const session=ensureRecursionSession();
      session.complete=recursionEarthIndex()>=0 && !!cardAt(recursionEarthIndex(),root);
      installRecursionBoard(root);
    }
    root.classList.add('relphi-board-ready');
    if(installSacredResumeGate(root))return;
    syncCardConsultation(root);
  }

  function clearCardsOnly(root=panel()) {
    if(readingActive())return concludeSacredReading(root);
    const bridge=optionsBridge();
    if (!root || !bridge || !canDraw() || openingKeyActive()) return false;
    if(!bridge.clearCards())return false;
    boardOpen=true;
    if (recursionActive()) {
      recursionSession={level:1,maxLevel:1,complete:false};
      recursionPortalLevel=0;
      setTimeout(()=>installRecursionBoard(panel()),0);
    }
    return true;
  }

  function installBespokeContinuation(root=panel()) {
    if(!root)return;
    root.querySelector('.relphi-bespoke-continue')?.remove();
    const bespoke=bespokeEditingAllowed(root)&&craftedReadingActive();
    const draw=root.querySelector('#drawRandomRowCard');
    if(draw&&bespoke&&!draw.closest('.relphi-deck-control')){
      const complete=nextUndrawnNativeIndex(root)==null;
      if(complete)draw.disabled=true;
      draw.setAttribute('aria-disabled',String(draw.disabled));
      draw.title=complete?'All Bespoke questions have cards.':'Draw the next Bespoke card';
    }
    if(!bespoke)return;
    const actions=root.querySelector('.relphi-history-actions');
    if(!actions)return;
    const button=document.createElement('button');
    button.type='button';
    button.className='relphi-bespoke-continue relphi-bespoke-ask-another';
    button.textContent='Clarifier';
    button.addEventListener('click',promptForBespokeQuestion);
    const undo=root.querySelector('#undoShortList');
    if(undo?.parentElement===actions) actions.insertBefore(button,undo);
    else actions.insertBefore(button,actions.firstChild);
  }

  function globalCapture(event) {
    const root=panel();
    const settingsTrigger=event.target.closest?.('#shortListPanel #relphiBoardSettingsButton');
    if(settingsTrigger&&root?.contains(settingsTrigger)){
      event.preventDefault();
      event.stopImmediatePropagation();
      openBoardSettings(root);
      return;
    }
    const resetBoardTrigger=event.target.closest?.('#shortListPanel #relphiResetBoard');
    if (resetBoardTrigger && root?.contains(resetBoardTrigger)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      resetBoardGlobal(root);
      return;
    }
    const openConclude=root?.querySelector('#relphiGatherCards');if(openConclude&&!event.target.closest?.('.relphi-conclude-split'))closeConcludeMenu(openConclude);
    const item=event.target.closest?.('#shortListPanel .card-row-board>.card-row-item[data-row-index]');
    const positionSticker=event.target.closest?.('#shortListPanel .card-row-position-panel');
    if(positionSticker&&root?.contains(positionSticker)&&(craftedReadingActive()||surfaceReadingSession||recursionActive()||boardHasCraftedStructure(root))){
      // Once a reading has begun, its questions/referents are part of the reading record.
      // A sticker click must not fall through to legacy/custom-layout question editing.
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (item && root?.contains(item) && !event.target.closest?.('button,input,textarea,select,label,.card-title-link,[contenteditable="true"],[data-row-transform-handle]')) {
      const index=Number(item.dataset.rowIndex);
      if (Number.isInteger(index)) {
        if (item.querySelector('[data-row-card]')) {
          event.preventDefault(); event.stopImmediatePropagation();
          if(revealedCardAt(index,root))optionsBridge()?.activateDescription?.(index);
          selectReadingCard(index);
          return;
        }
        if (isEmptyItem(item)) {
          event.preventDefault(); event.stopImmediatePropagation();
          if(!canDraw())return;
          drawReferent(index,root,'top');
          return;
        }
      }
    }
    if (openTool && !event.target.closest?.('.relphi-workspace-tools')) {
      openTool='';
      enhance(panel());
    }
  }

  function launchBespokeQuestion(question) {
    const root=panel();
    const text=String(question||'').trim();
    if(!root||!text||!optionsBridge()||!prefabBridge())return false;
    if(readingActive()||settingsOpen)return false;
    openBoard();
    settingsOpen=true;ensureSettingsTransaction(root);settingsMode='crafted';
    optionsSession=null;
    beginOptionsSession();
    optionsSession.path='bespoke';
    optionsSession.draft={
      ...optionsSession.draft,
      templateId:'',
      basedOnTemplateId:'',
      templateName:'',
      labels:[text],
      positionPacks:['full'],
      positionSettings:[{pack:'full',reversals:true,repeats:false,cardCount:1,linkTo:''}],
      pack:'full',
      reversals:true,
      repeats:false,
      stickers:true
    };
    if(!launchConfiguredReading(root,clone(optionsSession.draft)))return false;
    root.scrollIntoView?.({behavior:'smooth',block:'start'});
    setTimeout(()=>{const live=panel();if(!live)return;const next=nextUndrawnNativeIndex(live);if(next!=null)openAttune(next);},0);
    return true;
  }

  function appendBespokeQuestion(question) {
    const root=panel(),bridge=optionsBridge();
    const text=String(question||'').trim();
    if(!root||!bridge||!text||!craftedReadingActive()||persistedCraftedPath()!=='bespoke'||!canDraw())return false;
    const snap=bridge.capture();if(!snap)return false;
    const labels=Array.isArray(snap.shortListPositionLabels)?snap.shortListPositionLabels.slice():[];
    if(labels.length>=MAX_POSITIONS)return false;
    const originalMeta=Array.isArray(snap.rowPositionMeta)?snap.rowPositionMeta.map(item=>clone(item)||{}):[];
    labels.push(text);
    const positions=genericPositions(labels);
    snap.shortListPositionLabels=labels;
    snap.shortListPositionCardIds=Array.from({length:labels.length},(_,index)=>String(snap.shortListPositionCardIds?.[index]||''));
    snap.rowEnvelopeLayout={};snap.rowCardTransforms={};
    snap.rowPositionMeta=positions.map((item,index)=>{
      snap.rowEnvelopeLayout[index]={x:item.transform.x*CANVAS_W,y:item.transform.y*CANVAS_H};
      snap.rowCardTransforms[index]={scale:item.transform.scale,rotation:item.transform.rotation||0,zIndex:item.transform.zIndex||1};
      return {...(originalMeta[index]||{}),id:item.id,drawScope:originalMeta[index]?.drawScope||snap.rowDrawScope||'full',allowReversals:originalMeta[index]?.allowReversals??(snap.rowAllowReversals!==false),allowRepeats:originalMeta[index]?.allowRepeats??!!snap.rowAllowRepeats,cardCount:1,craftedPath:'bespoke',questionText:labels[index],openTransform:null};
    });
    snap.rowActiveLayout={version:1,id:'custom-active',name:String(snap.rowActiveLayout?.name||'Bespoke'),cardCount:labels.length,source:'custom',editable:true,basedOn:snap.rowActiveLayout?.basedOn||null,relphiCraftedPath:'bespoke',positions:positions.map((item,index)=>({...item,drawOrder:index+1,drawScope:snap.rowPositionMeta[index].drawScope,allowReversals:snap.rowPositionMeta[index].allowReversals,allowRepeats:snap.rowPositionMeta[index].allowRepeats,cardCount:1})),rules:{allowReversals:snap.rowAllowReversals!==false,allowRepeats:!!snap.rowAllowRepeats,drawScope:snap.rowDrawScope||'full'}};
    snap.rowLayoutLocked=false;
    bridge.restore(snap);
    setBoardMode(root,'crafted');
    setTimeout(()=>{const live=panel();if(!live)return;markSemanticPositions(live);updateLayoutClasses(live);zoomExtents();const next=nextUndrawnNativeIndex(live);if(next!=null)openAttune(next);},0);
    return true;
  }

  function promptForBespokeQuestion() {
    document.querySelector('.relphi-clarifier-modal')?.remove();
    const modal=document.createElement('section');
    modal.className='relphi-clarifier-modal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','relphiClarifierTitle');
    modal.innerHTML='<div class="relphi-clarifier-card"><button type="button" class="relphi-clarifier-close" aria-label="Close">×</button><span class="eyebrow">Clarifier</span><h2 id="relphiClarifierTitle">Ask a clarifying question</h2><p>What do you want to clarify from this reading?</p><label><span>Question</span><textarea id="relphiClarifierInput" rows="3" placeholder="Type your clarifying question…"></textarea></label><div class="relphi-clarifier-actions"><button type="button" class="relphi-button" data-clarifier-cancel>Cancel</button><button type="button" class="relphi-button relphi-button--primary" data-clarifier-add disabled>Add clarifier</button></div></div>';
    const close=()=>modal.remove();
    const input=modal.querySelector('#relphiClarifierInput');
    const add=modal.querySelector('[data-clarifier-add]');
    input?.addEventListener('input',()=>{add.disabled=!String(input.value||'').trim();});
    modal.querySelector('.relphi-clarifier-close')?.addEventListener('click',close);
    modal.querySelector('[data-clarifier-cancel]')?.addEventListener('click',close);
    modal.addEventListener('click',event=>{if(event.target===modal)close();});
    modal.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)&&!add.disabled){event.preventDefault();add.click();}
    });
    add?.addEventListener('click',()=>{
      const question=String(input?.value||'').trim();
      if(!question)return;
      if(appendBespokeQuestion(question))close();
      else {let error=modal.querySelector('[role="alert"]');if(!error){error=document.createElement('p');error.setAttribute('role','alert');add.parentElement.before(error);}error.textContent='Could not add a clarifier to this reading.';}
    });
    document.body.appendChild(modal);
    requestAnimationFrame(()=>input?.focus());
  }

  window.RelphiLaunchBespokeQuestion = launchBespokeQuestion;
  window.RelphiAppendBespokeQuestion = appendBespokeQuestion;
  window.RelphiDrawingBoardEnsureTopActions = ensureBoardChrome;

  window.addEventListener('click',globalCapture,true);
  document.addEventListener('keydown',event=>{
    const reader=document.querySelector('.relphi-focus-reader');
    const attune=document.querySelector('.relphi-attune-reader');
    const target=event.target;
    if(target?.matches?.('.card-row-drop-card')&&(event.key==='Enter'||event.key===' ')){event.preventDefault();target.click();return;}
    const editable=!!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''));
    if (attune && !editable && event.key==='ArrowRight') {
      const action=attune.querySelector('[data-attune-shared], [data-attune-random], [data-attune-confirm]:not(:disabled)');
      if(action){
        event.preventDefault();
        action.click();
      }
      return;
    }
    if (reader && !reader.closest('[hidden]') && !editable && (event.key==='ArrowLeft' || event.key==='ArrowRight')) {
      event.preventDefault();
      navigateFocusBy(event.key==='ArrowLeft' ? -1 : 1);
      return;
    }
    if (event.key!=='Escape') return;
    if (attune) closeAttune();
    else if (reader) closeFocus({acknowledge:true});
    else if (optionsSession) { /* Mode is permanent; Escape does not collapse Crafted mode. */ }
    else if (openTool) { openTool=''; enhance(panel()); }
  });
  document.addEventListener('relphi:drawing-board-rendered',()=>enhance(panel()));
  window.addEventListener('relphi:tarot-enhancements-ready',()=>enhance(panel()));
  let lastBoardViewportWidth=Math.round(window.innerWidth||document.documentElement.clientWidth||0);
  window.addEventListener('resize',()=>{
    const nextWidth=Math.round(window.innerWidth||document.documentElement.clientWidth||0);
    const widthChanged=Math.abs(nextWidth-lastBoardViewportWidth)>2;
    lastBoardViewportWidth=nextWidth;
    // Mobile browser chrome changes the visual viewport height while scrolling.
    // Do not refit the board for height-only resize events; that makes card art jump.
    if(boardOpen&&widthChanged)requestAnimationFrame(()=>zoomExtents());
  });

  function boot() {
    const root=panel();
    if (!root || !prefabBridge() || !optionsBridge() || !root.querySelector('.card-row-drawing-board')) return false;
    initialized=true;
    openBoard();
    return true;
  }
  function bootUntilReady(attempt=0){
    if(boot()) return;
    if(attempt<80) setTimeout(()=>bootUntilReady(attempt+1),100);
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>bootUntilReady(),{once:true});
  else bootUntilReady();
})();
