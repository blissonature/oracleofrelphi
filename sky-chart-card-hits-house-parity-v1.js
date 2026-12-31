// Card Hits Houses parity: compact ledger styling; foundation interactions own hover/focus.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyCardHitsHouseParityV1)return;
window.__relphiSkyCardHitsHouseParityV1=true;

const STYLE_ID='skyCardHitsHouseParityV1Styles';

function installStyles(){
  if(document.getElementById(STYLE_ID))return;
  const style=document.createElement('style');style.id=STYLE_ID;
  style.textContent=`
    /* Houses should read as the sibling ledger to Placements, not as a separate visual system. */
    .sky-card-hits-structure:has(.sky-card-houses){gap:.7rem!important}
    .sky-card-houses{
      display:grid!important;gap:0!important;min-width:0!important;container-type:inline-size;
      border:1px solid rgba(31,27,24,.11)!important;border-radius:.72rem!important;
      background:#fffdfa!important;overflow:hidden!important
    }
    .sky-card-house-row,
    .sky-card-house-row[data-ruler-spans-enhanced="true"]{
      display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:0!important;
      min-width:0!important;margin:0!important;padding:0!important;
      border:0!important;border-bottom:1px solid rgba(31,27,24,.075)!important;
      border-radius:0!important;background:#fffdfa!important;overflow:hidden!important
    }
    .sky-card-house-row:last-child{border-bottom:0!important}
    .sky-card-house-toggle{
      appearance:none!important;display:grid!important;
      grid-template-columns:20px minmax(0,1fr) max-content!important;align-items:center!important;
      gap:7px!important;width:100%!important;min-height:32px!important;
      margin:0!important;padding:4px 10px!important;border:0!important;border-radius:0!important;
      background:#fffdfa!important;color:#211d19!important;cursor:pointer!important;text-align:left!important
    }
    .sky-card-house-toggle:hover,
    .sky-card-house-toggle:focus-visible{
      background:#f8f3ed!important;outline:none!important
    }
    .sky-card-house-row:hover>.sky-card-house-toggle,
    .sky-card-house-row:focus-within:has(:focus-visible)>.sky-card-house-toggle{
      box-shadow:inset 3px 0 0 var(--sky-house-unit-color,var(--slot-color,#777))!important
    }
    .sky-card-house-toggle[aria-expanded="true"]{border-bottom:1px solid rgba(31,27,24,.075)!important}
    .sky-card-house-toggle>.relphi-house-medallion{
      display:grid!important;place-items:center!important;justify-self:start!important;
      flex:0 0 18px!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;
      margin:0!important;font-size:.58rem!important;line-height:18px!important
    }
    .sky-card-house-toggle-range{
      display:flex!important;align-items:center!important;gap:.12rem!important;min-width:0!important;
      overflow:visible!important;color:#5d554e!important;
      font:650 .67rem/1.2 system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;
      white-space:nowrap!important
    }
    .sky-card-house-toggle-range-text{white-space:nowrap!important}
    .sky-card-house-toggle-arrow{margin:0 .02rem!important;opacity:.56!important}
    .sky-card-house-hit-count{align-self:center!important;margin:0!important}
    .sky-card-house-detail{border-radius:0!important}
    @media(max-width:520px){
      .sky-card-house-toggle{grid-template-columns:19px minmax(0,1fr) max-content!important;gap:6px!important;min-height:32px!important;padding:4px 9px!important}
      .sky-card-house-toggle>.relphi-house-medallion{flex-basis:17px!important;width:17px!important;height:17px!important;min-width:17px!important;min-height:17px!important}
      .sky-card-house-toggle-range{font-size:.65rem!important;gap:.1rem!important}
      .sky-card-house-hit-count{transform:scale(.92);transform-origin:right center}
    }
    /* Comparison cards can be narrow even on a wide desktop. Keep all three
       columns in the ledger by sizing the glyphs and tally to the card itself. */
    @container (max-width: 255px){
      .sky-card-house-toggle{grid-template-columns:18px minmax(0,1fr) max-content!important;gap:4px!important;padding:4px 5px!important}
      .sky-card-house-toggle-range{gap:.08rem!important;font-size:.64rem!important}
      .sky-card-house-toggle-glyph{--sky-card-house-glyph-size:23px}
      .sky-card-house-hit-count{--tally-px:.75px;transform:none}
    }
    @container (max-width: 205px){
      .sky-card-house-toggle{gap:3px!important;padding:4px 4px!important}
      .sky-card-house-toggle-range{gap:.05rem!important;font-size:.60rem!important}
      .sky-card-house-toggle-glyph{--sky-card-house-glyph-size:21px}
      .sky-card-house-hit-count{--tally-px:.65px}
    }
  `;
  document.head.appendChild(style);
}

document.readyState==='loading'?document.addEventListener('DOMContentLoaded',installStyles,{once:true}):installStyles();
})();
