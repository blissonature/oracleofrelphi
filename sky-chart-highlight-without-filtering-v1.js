// Relationship rows highlight their wheel line without changing list membership.
// Wheel gestures retain ownership of dimming/isolation and mark related list rows.
(function () {
  'use strict';
  if (!/(^|\/)sky-chart\.html$/.test(location.pathname)) return;
  if (window.__relphiSkyHighlightWithoutFilteringV3) return;
  window.__relphiSkyHighlightWithoutFilteringV1 = true;
  window.__relphiSkyHighlightWithoutFilteringV2 = true;
  window.__relphiSkyHighlightWithoutFilteringV3 = true;

  let visibilityQueued = false;
  let rowsByIndex = new Map();
  let linesByIdentity = new Map();
  let linesByIndex = new Map();
  let wheelRelatedRows = new Set();
  let hoveredRow = null;
  let hoveredLines = new Set();
  let hoverFilterActive = false;

  function endpointSky(node, side) {
    const explicit = String(node?.dataset?.[side === 'left' ? 'leftSky' : 'rightSky'] || '').toUpperCase();
    if (explicit === 'A' || explicit === 'B') return explicit;
    const mode = String(node?.dataset?.relationshipMode || '').toUpperCase();
    if (mode === 'A-A') return 'A';
    if (mode === 'B-B') return 'B';
    return side === 'left' ? 'A' : 'B';
  }

  function relationshipIdentity(node){return window.RelphiHarmonicOrb.relationshipIdentity(node)}

  function addMappedLine(map, key, line) {
    if (!key) return;
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(line);
  }

  // relationIndex is a render address, not relationship identity. Foundation wheel
  // lines already carry the same endpoint/aspect identity as relationship rows.
  // Rebind after each relationship-producing lifecycle event so A-B, A-A and B-B
  // all settle against the completed relationship list.
  function synchronizeLineIdentity() {
    clearRowHover();
    const rowsByIdentity = new Map();
    rowsByIndex = new Map();

    document.querySelectorAll('.sky-foundation-relationship-row[data-relation-index]').forEach(row => {
      const index = String(row.dataset.relationIndex || '');
      const identity = relationshipIdentity(row);
      if (index) rowsByIndex.set(index, row);
      if (identity) rowsByIdentity.set(identity, index);
    });

    const nextByIdentity = new Map();
    const nextByIndex = new Map();
    document.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)').forEach(line => {
      const identity = relationshipIdentity(line);
      const index = identity ? rowsByIdentity.get(identity) : undefined;
      if (index === undefined) {
        // Intrasky rows are appended after the first interactions-ready pass. Keep
        // the foundation's AA-/BB- address intact until that row owner has finished;
        // deleting it here made the visibility controllers permanently hide the line.
        line.dataset.relationshipIdentityPending = 'true';
        return;
      }
      delete line.dataset.relationshipIdentityPending;
      line.dataset.relationIndex = index;
      line.dataset.interactive = 'aspect';
      line.dataset.focusPiece = 'aspect';
      line.classList.add('sky-foundation-interactive', 'sky-foundation-aspect');
      addMappedLine(nextByIdentity, identity, line);
      addMappedLine(nextByIndex, index, line);
    });
    linesByIdentity = nextByIdentity;
    linesByIndex = nextByIndex;
    setWheelRelated([]);
  }

  function restoreVisibility(){visibilityQueued=false;}

  function synchronizeAllRelationships() {
    synchronizeLineIdentity();
    setWheelRelated([]);
    restoreVisibility();
  }

  function queueVisibilityRestore() {
    if (visibilityQueued) return;
    visibilityQueued = true;
    queueMicrotask(restoreVisibility);
  }

  function setWheelRelated(indexes) {
    const next = new Set();
    (indexes || []).forEach(value => {
      const row = rowsByIndex.get(String(value));
      if (row && !row.hidden) next.add(row);
    });

    wheelRelatedRows.forEach(row => {
      if (!next.has(row)) row.classList.remove('is-wheel-related');
    });
    next.forEach(row => {
      if (!wheelRelatedRows.has(row)) row.classList.add('is-wheel-related');
    });
    wheelRelatedRows = next;
  }

  function clearRowHover() {
    if (hoveredRow) hoveredRow.classList.remove('is-row-hovered');
    hoveredLines.forEach(line => line.classList.remove('is-row-hovered'));
    hoveredRow = null;
    hoveredLines = new Set();
    window.dispatchEvent(new CustomEvent('relphi:relationship-row-hover',{detail:{row:null}}));
  }

  function setRowHover(row) {
    if (row === hoveredRow) return;
    clearRowHover();
    if (!row) return;

    row.classList.add('is-row-hovered');
    hoveredRow = row;
    const identity = relationshipIdentity(row);
    const index = String(row.dataset.relationIndex || '');
    const lines = (identity && linesByIdentity.get(identity)) || (index && linesByIndex.get(index)) || new Set();
    hoveredLines = new Set(lines);
    hoveredLines.forEach(line => line.classList.add('is-row-hovered'));
    window.dispatchEvent(new CustomEvent('relphi:relationship-row-hover',{detail:{row}}));
  }

  function bind() {
    const root = document.getElementById('skyFoundationRoot');
    if (!root || root.dataset.highlightWithoutFilteringBound === 'true') return;
    root.dataset.highlightWithoutFilteringBound = 'true';

    window.addEventListener('relphi:sky-foundation-filter-changed', event => {
      const state = event.detail?.state || null;
      const mode = state?.mode || '';
      const hover = mode === 'hover' || (!state && hoverFilterActive);
      hoverFilterActive = mode === 'hover';

      if (mode === 'selected') {
        setWheelRelated([]);
        queueVisibilityRestore();
        return;
      }

      if (hover) {
        setWheelRelated(mode === 'hover' ? event.detail.relationshipIndexes || [] : []);
        return;
      }

      setWheelRelated([]);
      queueVisibilityRestore();
    });

    // Pointer position is authoritative for transient row hover, even when
    // sorting or a re-render changes the node under a stationary pointer.
    document.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      const row = event.target.closest?.('#skyFoundationResults .sky-foundation-relationship-row') || null;
      setRowHover(row);
    }, true);
    document.addEventListener('pointerout', event => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      if (!hoveredRow || hoveredRow.contains(event.relatedTarget)) return;
      const next = event.relatedTarget?.closest?.('#skyFoundationResults .sky-foundation-relationship-row') || null;
      setRowHover(next);
    }, true);
    root.addEventListener('focusin', event => {
      const row = event.target.closest('.sky-foundation-relationship-row');
      if (row && event.target.matches(':focus-visible')) setRowHover(row);
    });

    root.addEventListener('focusout', event => {
      const row = event.target.closest('.sky-foundation-relationship-row');
      if (!row || row.contains(event.relatedTarget)) return;
      clearRowHover();
    });

    window.addEventListener('relphi:sky-results-view-changed',clearRowHover);
    window.addEventListener('blur', () => {clearRowHover();setWheelRelated([])});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {clearRowHover();setWheelRelated([])}
    });
  }

  function start() {
    bind();
    synchronizeLineIdentity();
    window.addEventListener('relphi:sky-foundation-ready', bind);
    [
      'relphi:sky-foundation-interactions-ready',
      'relphi:sky-intrasky-relationships-ready',
      'relphi:sky-intrasky-b-relationships-ready'
    ].forEach(name => window.addEventListener(name, synchronizeAllRelationships));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
