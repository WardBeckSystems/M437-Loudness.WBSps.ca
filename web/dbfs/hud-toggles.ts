/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lookup of the HUD elements, and the on/off toggles of the traces (the HUD checkboxes and the drawer checkboxes).
 *
 * Why: the HUD and the drawer have a checkbox for each trace, and both must show the same state.
 * Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';
import { bindMarkParts } from './mark-parts';

/** The name of a trace flag on DbfsView. Why: the toggles set these flags. */
export type TraceKey = 'showLeftChannel' | 'showRightChannel' | 'showSum' | 'showDifference' | 'showLufs' | 'showLufsShortTerm' | 'showLufsIntegrated';

/** Each trace flag, its localStorage key and the id of its drawer checkbox. Why: the HUD and the drawer use the same list. */
export const TRACE_TOGGLES: { key: TraceKey; storage: string; drawerId: string }[] = [
  { key: 'showLeftChannel', storage: 'xtm_scope_show_cha', drawerId: 'chkShowChA' },
  { key: 'showRightChannel', storage: 'xtm_scope_show_chb', drawerId: 'chkShowChB' },
  { key: 'showSum', storage: 'xtm_scope_show_sum', drawerId: 'chkShowSum' },
  { key: 'showDifference', storage: 'xtm_scope_show_diff', drawerId: 'chkShowDiff' },
  { key: 'showLufs', storage: 'xtm_scope_show_lufs', drawerId: 'chkShowLufs' },
  { key: 'showLufsShortTerm', storage: 'xtm_scope_show_lufs_s', drawerId: 'chkShowLufsS' },
  { key: 'showLufsIntegrated', storage: 'xtm_scope_show_lufs_i', drawerId: 'chkShowLufsI' }
];

/** Keeps the HUD's readouts, checkboxes and rows on the view. Why: the render must not look them up in each frame. */
export function queryHudElements(view: DbfsView, container: HTMLElement): void {
  view.hudElement = container.querySelector('#dbfsHoverHud');
  view.hudLeftChannel = container.querySelector('#hudChA');
  view.hudRightChannel = container.querySelector('#hudChB');
  view.hudSum = container.querySelector('#hudSum');
  view.hudDifference = container.querySelector('#hudDiff');
  view.hudLufsMomentary = container.querySelector('#hudLufsM');
  view.hudLufsShortTerm = container.querySelector('#hudLufsS');
  view.hudLufsIntegrated = container.querySelector('#hudLufsI');
  view.hudLra = container.querySelector('#hudLra');
  view.hudMaximum = container.querySelector('#hudMax');
  view.hudClipRow = container.querySelector('#hudClipRow');
  view.hudClips = container.querySelector('#hudClips');
  view.hudTimeMode = container.querySelector('#hudTimeMode');
  view.wrapper = container.querySelector('.dbfs-canvas-wrapper');
  view.dockContainer = null;
  view.dockButton = container.querySelector('#btnDockHud');

  // The HUD's trace checkboxes.
  view.hudCheckboxLeftChannel = container.querySelector('#hudChkChA');
  view.hudCheckboxRightChannel = container.querySelector('#hudChkChB');
  view.hudCheckboxSum = container.querySelector('#hudChkSum');
  view.hudCheckboxDifference = container.querySelector('#hudChkDiff');
  view.hudCheckboxLufsMomentary = container.querySelector('#hudChkLufsM');
  view.hudCheckboxLufsShortTerm = container.querySelector('#hudChkLufsS');
  view.hudCheckboxLufsIntegrated = container.querySelector('#hudChkLufsI');

  view.hudRowLeftChannel = container.querySelector('#hudRowChA');
  view.hudRowRightChannel = container.querySelector('#hudRowChB');
  view.hudRowSum = container.querySelector('#hudRowSum');
  view.hudRowDifference = container.querySelector('#hudRowDiff');
  view.hudRowLufsMomentary = container.querySelector('#hudRowLufsM');
  view.hudRowLufsShortTerm = container.querySelector('#hudRowLufsS');
  view.hudRowLufsIntegrated = container.querySelector('#hudRowLufsI');
  // ON THE CHART: the label's parts and the marks (mark-parts.ts)
  bindMarkParts(container);
}

/** Gives each HUD checkbox with its row and its trace flag, in the order of TRACE_TOGGLES. Why: the sync and the bind use the same pairs. */
function hudPairs(view: DbfsView): [HTMLInputElement | null, HTMLElement | null, TraceKey][] {
  return [
    [view.hudCheckboxLeftChannel, view.hudRowLeftChannel, 'showLeftChannel'],
    [view.hudCheckboxRightChannel, view.hudRowRightChannel, 'showRightChannel'],
    [view.hudCheckboxSum, view.hudRowSum, 'showSum'],
    [view.hudCheckboxDifference, view.hudRowDifference, 'showDifference'],
    [view.hudCheckboxLufsMomentary, view.hudRowLufsMomentary, 'showLufs'],
    [view.hudCheckboxLufsShortTerm, view.hudRowLufsShortTerm, 'showLufsShortTerm'],
    [view.hudCheckboxLufsIntegrated, view.hudRowLufsIntegrated, 'showLufsIntegrated']
  ];
}

/** Sets the HUD checkboxes, the dim HUD rows and the drawer checkboxes from the trace flags. Why: a change in one place shows in each place. */
export function updateTraceToggles(view: DbfsView): void {
  const pairs = hudPairs(view);
  for (const [checkbox, , key] of pairs) if (checkbox) checkbox.checked = view[key];
  for (const [, row, key] of pairs) if (row) row.classList.toggle('trace-off', !view[key]);
  const drawer = TRACE_TOGGLES.map(toggle => document.getElementById(toggle.drawerId) as HTMLInputElement | null);
  TRACE_TOGGLES.forEach((toggle, index) => { const element = drawer[index]; if (element) element.checked = view[toggle.key]; });
  view.graphDirty = true;
}

/** Connects the HUD checkboxes: a change sets the trace, saves it and syncs each checkbox. Why: initialiseCanvas calls it once. */
export function bindHudTraceToggles(view: DbfsView): void {
  hudPairs(view).forEach(([checkbox, , key], index) => {
    if (!checkbox) return;
    const storage = TRACE_TOGGLES[index].storage;
    checkbox.addEventListener('change', (domEvent: any) => {
      view[key] = domEvent.target.checked;
      localStorage.setItem(storage, String(view[key]));
      updateTraceToggles(view);
    });
  });
  view._updateTraceToggles = () => updateTraceToggles(view);
  updateTraceToggles(view);
}

/** Connects the drawer's trace checkboxes. Why: the drawer also turns the traces on and off. */
export function bindDrawerTraceToggles(view: DbfsView): void {
  for (const toggle of TRACE_TOGGLES) {
    const checkbox = document.getElementById(toggle.drawerId) as HTMLInputElement | null;
    if (!checkbox) continue;
    checkbox.checked = view[toggle.key];
    checkbox.addEventListener('change', (domEvent: any) => {
      view[toggle.key] = domEvent.target.checked;
      localStorage.setItem(toggle.storage, String(view[toggle.key]));
      if (view._updateTraceToggles) view._updateTraceToggles();
    });
  }
}
