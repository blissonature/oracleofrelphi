// One relationship state contract for filtered rows, wheel lines, and explicit selection.
(function () {
  'use strict';
  if (!/(^|\/)sky-chart\.html$/.test(location.pathname)) return;
  if (window.__relphiSkyRelationshipStateContractV1) return;
  window.__relphiSkyRelationshipStateContractV1 = true;

  const HIDDEN_CLASSES = Object.freeze([
    'sky-foundation-single-sky-cross-hidden',
    'sky-chart-filter-hidden',
    'sky-chart-orb-hidden',
    'sky-orb-filter-hidden',
    'sky-chart-multiselect-hidden',
    'sky-chart-house-multiselect-hidden',
    'sky-chart-aspect-multiselect-hidden'
  ]);
  const VISIBILITY_CLASSES = Object.freeze([
    ...HIDDEN_CLASSES,
    'sky-chart-sign-filter-hidden',
    'sky-chart-semantic-hidden'
  ]);

  let explicitSelectionStarted = false;
  let queued = false;
  let applying = false;
  let relationshipObserver = null;
  let observedRelationships = null;
  let selectedObserver = null;
  let observedSelected = null;
  let hoverFilterActive = false;

  function relationshipTarget(target) {
    return target?.closest?.(
      '.sky-foundation-relationship-row[data-relation-index], .sky-foundation-aspect[data-relation-index]'
    ) || null;
  }

  function clearAutomaticSelection() {
    if (explicitSelectionStarted) return;

    document.querySelectorAll('.sky-foundation-relationship-row[aria-current]')
      .forEach(row => row.removeAttribute('aria-current'));
    document.querySelectorAll('.sky-foundation-aspect[data-selected-relation]')
      .forEach(line => delete line.dataset.selectedRelation);

    const panel = document.getElementById('skySelectedRelationship');
    if (panel) {
      if (!panel.hidden) panel.hidden = true;
      panel.removeAttribute('data-relation-index');
      if (panel.dataset.selectionSource !== 'awaiting-explicit-user-selection') panel.dataset.selectionSource = 'awaiting-explicit-user-selection';
    }

    const root = document.getElementById('skyFoundationRoot');
    if (root && root.dataset.relationshipSelectionCleared !== 'true') root.dataset.relationshipSelectionCleared = 'true';
  }

  function synchronize() {
    queued = false;
    if (applying) return;
    applying = true;

    // Diagnostics only. Explicit filter owners determine line eligibility;
    // list presentation (focus, ranking and result cap) cannot hide geometry.
    const rows = [...document.querySelectorAll('.sky-foundation-relationship-row[data-relation-index]')];
    const lines = [...document.querySelectorAll('.sky-foundation-aspect[data-relation-index]')];
    document.documentElement.dataset.skyVisibleRelationshipRows = String(rows.filter(row => !row.hidden && getComputedStyle(row).display !== 'none').length);
    document.documentElement.dataset.skyVisibleRelationshipLines = String(lines.filter(line => !line.hidden && getComputedStyle(line).display !== 'none').length);

    clearAutomaticSelection();
    applying = false;
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(synchronize);
  }

  function markExplicitSelection(event) {
    const target = relationshipTarget(event.target);
    if (!target) return;
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
    explicitSelectionStarted = true;
    document.documentElement.dataset.skyRelationshipSelectionPolicy = 'explicit';
  }

  function classVisibilityChanged(record) {
    if (record.attributeName !== 'class') return false;
    const row = record.target?.closest?.('.sky-foundation-relationship-row[data-relation-index]');
    if (!row) return false;
    const before = new Set(String(record.oldValue || '').split(/\s+/).filter(Boolean));
    return VISIBILITY_CLASSES.some(className => before.has(className) !== row.classList.contains(className));
  }

  function relationshipMutationMatters(record) {
    if (record.type === 'childList') return record.addedNodes.length > 0 || record.removedNodes.length > 0;
    if (!record.target?.matches?.('.sky-foundation-relationship-row[data-relation-index]')) return false;
    if (record.attributeName === 'class') return classVisibilityChanged(record);
    return ['hidden','style','aria-current'].includes(record.attributeName);
  }

  function bindObservers() {
    const relationships = document.getElementById('skyFoundationRelationships');
    if (relationships !== observedRelationships) {
      relationshipObserver?.disconnect();
      observedRelationships = relationships;
      if (relationships) {
        relationshipObserver = new MutationObserver(records => {
          if (applying) return;
          if (records.some(relationshipMutationMatters)) schedule();
        });
        relationshipObserver.observe(relationships, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'hidden', 'style', 'aria-current'],
          attributeOldValue: true
        });
      }
    }

    const selected = document.getElementById('skySelectedRelationship');
    if (selected !== observedSelected) {
      selectedObserver?.disconnect();
      observedSelected = selected;
      if (selected) {
        selectedObserver = new MutationObserver(() => { if (!applying) schedule(); });
        selectedObserver.observe(selected, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['hidden', 'data-relation-index']
        });
      }
    }
  }

  function scheduleStructural() {
    bindObservers();
    schedule();
  }

  function isHoverFilterEvent(event) {
    const state = event.detail?.state || null;
    const hover = state?.mode === 'hover' || (!state && hoverFilterActive);
    hoverFilterActive = state?.mode === 'hover';
    return hover;
  }

  function start() {
    document.addEventListener('pointerdown', markExplicitSelection, true);
    document.addEventListener('keydown', markExplicitSelection, true);
    bindObservers();

    [
      'relphi:sky-foundation-ready',
      'relphi:sky-foundation-interactions-ready',
      'relphi:sky-placement-multiselect-changed',
      'relphi:sky-house-multiselect-changed',
      'relphi:sky-aspect-multiselect-changed',
      'relphi:sky-single-sky-aspects-rendered',
      'relphi:selected-relationship-rendered'
    ].forEach(name => window.addEventListener(name, scheduleStructural));
    window.addEventListener('relphi:sky-foundation-filter-changed', event => {
      if (!isHoverFilterEvent(event)) scheduleStructural();
    });

    document.documentElement.dataset.skyRelationshipSelectionPolicy = 'awaiting-user';
    scheduleStructural();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once:true });
  } else {
    start();
  }
})();
