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
export type TraceKey = 'showChA' | 'showChB' | 'showSum' | 'showDiff' | 'showLufs' | 'showLufsS' | 'showLufsI';

/** Each trace flag, its localStorage key and the id of its drawer checkbox. Why: the HUD and the drawer use the same list. */
export const TRACE_TOGGLES: { key: TraceKey; storage: string; drawerId: string }[] = [
  { key: 'showChA', storage: 'xtm_scope_show_cha', drawerId: 'chkShowChA' },
  { key: 'showChB', storage: 'xtm_scope_show_chb', drawerId: 'chkShowChB' },
  { key: 'showSum', storage: 'xtm_scope_show_sum', drawerId: 'chkShowSum' },
  { key: 'showDiff', storage: 'xtm_scope_show_diff', drawerId: 'chkShowDiff' },
  { key: 'showLufs', storage: 'xtm_scope_show_lufs', drawerId: 'chkShowLufs' },
  { key: 'showLufsS', storage: 'xtm_scope_show_lufs_s', drawerId: 'chkShowLufsS' },
  { key: 'showLufsI', storage: 'xtm_scope_show_lufs_i', drawerId: 'chkShowLufsI' }
];

/** Keeps the HUD's readouts, checkboxes and rows on the view. Why: the render must not look them up in each frame. */
export function queryHudElements(v: DbfsView, container: HTMLElement): void {
  v.hudElement = container.querySelector('#dbfsHoverHud');
  v.hudLeftChannel = container.querySelector('#hudChA');
  v.hudRightChannel = container.querySelector('#hudChB');
  v.hudSum = container.querySelector('#hudSum');
  v.hudDifference = container.querySelector('#hudDiff');
  v.hudLufsMomentary = container.querySelector('#hudLufsM');
  v.hudLufsShortTerm = container.querySelector('#hudLufsS');
  v.hudLufsIntegrated = container.querySelector('#hudLufsI');
  v.hudLra = container.querySelector('#hudLra');
  v.hudMaximum = container.querySelector('#hudMax');
  v.hudClipRow = container.querySelector('#hudClipRow');
  v.hudClips = container.querySelector('#hudClips');
  v.hudTimeMode = container.querySelector('#hudTimeMode');
  v.wrapper = container.querySelector('.dbfs-canvas-wrapper');
  v.dockContainer = null;
  v.dockButton = container.querySelector('#btnDockHud');

  // The HUD's trace checkboxes.
  v.hudCheckboxLeftChannel = container.querySelector('#hudChkChA');
  v.hudCheckboxRightChannel = container.querySelector('#hudChkChB');
  v.hudCheckboxSum = container.querySelector('#hudChkSum');
  v.hudCheckboxDifference = container.querySelector('#hudChkDiff');
  v.hudCheckboxLufsMomentary = container.querySelector('#hudChkLufsM');
  v.hudCheckboxLufsShortTerm = container.querySelector('#hudChkLufsS');
  v.hudCheckboxLufsIntegrated = container.querySelector('#hudChkLufsI');

  v.hudRowLeftChannel = container.querySelector('#hudRowChA');
  v.hudRowRightChannel = container.querySelector('#hudRowChB');
  v.hudRowSum = container.querySelector('#hudRowSum');
  v.hudRowDifference = container.querySelector('#hudRowDiff');
  v.hudRowLufsMomentary = container.querySelector('#hudRowLufsM');
  v.hudRowLufsShortTerm = container.querySelector('#hudRowLufsS');
  v.hudRowLufsIntegrated = container.querySelector('#hudRowLufsI');
  // ON THE CHART: the label's parts and the marks (mark-parts.ts)
  bindMarkParts(container);
}

/** Gives each HUD checkbox with its row and its trace flag, in the order of TRACE_TOGGLES. Why: the sync and the bind use the same pairs. */
function hudPairs(v: DbfsView): [HTMLInputElement | null, HTMLElement | null, TraceKey][] {
  return [
    [v.hudCheckboxLeftChannel, v.hudRowLeftChannel, 'showChA'],
    [v.hudCheckboxRightChannel, v.hudRowRightChannel, 'showChB'],
    [v.hudCheckboxSum, v.hudRowSum, 'showSum'],
    [v.hudCheckboxDifference, v.hudRowDifference, 'showDiff'],
    [v.hudCheckboxLufsMomentary, v.hudRowLufsMomentary, 'showLufs'],
    [v.hudCheckboxLufsShortTerm, v.hudRowLufsShortTerm, 'showLufsS'],
    [v.hudCheckboxLufsIntegrated, v.hudRowLufsIntegrated, 'showLufsI']
  ];
}

/** Sets the HUD checkboxes, the dim HUD rows and the drawer checkboxes from the trace flags. Why: a change in one place shows in each place. */
export function updateTraceToggles(v: DbfsView): void {
  const pairs = hudPairs(v);
  for (const [chk, , key] of pairs) if (chk) chk.checked = v[key];
  for (const [, row, key] of pairs) if (row) row.classList.toggle('trace-off', !v[key]);
  const drawer = TRACE_TOGGLES.map(t => document.getElementById(t.drawerId) as HTMLInputElement | null);
  TRACE_TOGGLES.forEach((t, i) => { const el = drawer[i]; if (el) el.checked = v[t.key]; });
  v.graphDirty = true;
}

/** Connects the HUD checkboxes: a change sets the trace, saves it and syncs each checkbox. Why: initCanvas calls it once. */
export function bindHudTraceToggles(v: DbfsView): void {
  hudPairs(v).forEach(([chk, , key], i) => {
    if (!chk) return;
    const storage = TRACE_TOGGLES[i].storage;
    chk.addEventListener('change', (e: any) => {
      v[key] = e.target.checked;
      localStorage.setItem(storage, String(v[key]));
      updateTraceToggles(v);
    });
  });
  v._updateTraceToggles = () => updateTraceToggles(v);
  updateTraceToggles(v);
}

/** Connects the drawer's trace checkboxes. Why: the drawer also turns the traces on and off. */
export function bindDrawerTraceToggles(v: DbfsView): void {
  for (const t of TRACE_TOGGLES) {
    const chk = document.getElementById(t.drawerId) as HTMLInputElement | null;
    if (!chk) continue;
    chk.checked = v[t.key];
    chk.addEventListener('change', (e: any) => {
      v[t.key] = e.target.checked;
      localStorage.setItem(t.storage, String(v[t.key]));
      if (v._updateTraceToggles) v._updateTraceToggles();
    });
  }
}
