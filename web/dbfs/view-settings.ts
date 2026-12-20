/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The setters of the view: the HUD dock, the log-warp beta, the time scale, the capture length and the canvas size.
 *
 * Why: each setter changes the state and the controls that show it. Used by: dbfs-view.ts.
 */
import { computeLayout } from './layout';
import type { DbfsView } from '../dbfs-view';
import type { TimeScaleMode } from '../../../src/types/telemetry';

/** The icon of the dock key when the HUD is docked. Why: the key shows what a click does. */
const ICON_UNDOCK = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>`;
/** The icon of the dock key when the HUD floats. Why: see ICON_UNDOCK. */
const ICON_DOCK = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2v10M17 7l-5 5-5-5M4 17h16M4 21h16"/></svg>`;

/** Docks or floats the HUD, saves the choice and updates the dock key. Why: the dock key and the drawer checkbox call it. */
export function setDocked(v: DbfsView, docked: boolean): void {
  v.isDocked = !!docked;
  try {
    localStorage.setItem('xtm_hud_docked', v.isDocked ? 'true' : 'false');
  } catch (_) {}

  const chkDockHud = document.getElementById('chkDockHud') as HTMLInputElement | null;
  if (chkDockHud) chkDockHud.checked = v.isDocked;

  if (v.dockButton) {
    v.dockButton.title = v.isDocked ? 'Undock to auto-hiding floating HUD' : 'Pin / Dock HUD in scope';
    v.dockButton.innerHTML = v.isDocked ? ICON_UNDOCK : ICON_DOCK;
  }

  if (v.hudElement) {
    if (v.isDocked) {
      v.hudElement.classList.add('docked');
      v.hudElement.style.display = v.showHoverTelemetry ? 'flex' : 'none';
    } else {
      v.hudElement.classList.remove('docked');
      v.hudElement.style.display = v.showHoverTelemetry ? '' : 'none';
    }
  }
}

/** Sets the log warp (beta, min. 1). Why: the log-warp select changes how much room the recent history gets. */
export function setBeta(v: DbfsView, b: number): void {
  v.beta = Math.max(1, b);
  v.logBetaDenominator = Math.log(1 + v.beta);
  v.graphDirty = true;
}

/** Sets the time scale and updates its keys. SUPER LOG also sets beta to 60. Why: the time-scale keys and the select call it. */
export function setTimeMode(v: DbfsView, mode: TimeScaleMode): void {
  v.timeMode = mode;
  v.graphDirty = true;
  const btnLog = document.getElementById('btnScopeLog');
  const btnSuperLog = document.getElementById('btnScopeSuperLog');
  const btnLin = document.getElementById('btnScopeLin');
  const btnSamples = document.getElementById('btnScopeSamples');
  const logOptRow = document.getElementById('scopeLogOptionsRow');
  if (btnLog && btnLin) {
    btnLog.classList.toggle('active', mode === 'log');
    if (btnSuperLog) btnSuperLog.classList.toggle('active', mode === 'super_log');
    btnLin.classList.toggle('active', mode === 'lin');
    if (btnSamples) btnSamples.classList.toggle('active', mode === 'samples');
  }
  if (mode === 'super_log') {
    v.setBeta(60);
    const warpSel = document.getElementById('selectScopeLogWarp') as HTMLSelectElement | null;
    if (warpSel) warpSel.value = '60';
  }
  if (logOptRow) {
    logOptRow.style.display = (mode === 'log' || mode === 'super_log') ? 'flex' : 'none';
  }
}

/** Sets the capture length (1 s … the max.) and updates its slider and label. Why: the length slider and a saved config call it. */
export function setCaptureLength(v: DbfsView, seconds: number): void {
  v.captureLength = Math.max(1, Math.min(v.maximumCaptureSeconds || 300, seconds));
  const lengthVal = document.getElementById('scopeLengthVal');
  const lengthSlider = document.getElementById('scopeLengthSlider') as HTMLInputElement | null;
  if (lengthVal) lengthVal.textContent = v.formatDuration(v.captureLength);
  if (lengthSlider) lengthSlider.value = String(v.secondsToSlider(v.captureLength));
  v.graphDirty = true;
}

/**
 * Sizes the canvases to the scope's box (max. 2 device pixels for each CSS pixel). Why: a resize must not stretch the graph.
 * box: the wrapper's size in CSS pixels from the ResizeObserver; without it, this function measures the wrapper.
 */
export function handleResize(v: DbfsView, box?: { width: number; height: number }): void {
  if (!v.canvas || !v.canvas.parentElement) return;
  const rect = box ?? v.canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(rect.width * dpr);
  const h = Math.round(rect.height * dpr);
  if (w > 0 && h > 0 && (v.canvas.width !== w || v.canvas.height !== h)) {
    v.canvas.width = w;
    v.canvas.height = h;
    v.width = w;
    v.height = h;
    v.devicePixelRatio = dpr;
    if (!v.graphCanvas) {
      v.graphCanvas = document.createElement('canvas');
    }
    v.graphCanvas.width = w;
    v.graphCanvas.height = h;
    v.graphContext = v.graphCanvas.getContext('2d', { alpha: true });
    v.graphDirty = true;
  }
  // Make the SCALE module as wide as the margin of the scale (dbfs-modules.css).
  // Write the value only when it changed: each write dirties the page's style, and the observer calls this often (XTM.WBSps.ca#98).
  if (v.width > 0 && v.container) {
    const padl = `${computeLayout(v).padL / (v.devicePixelRatio || 1)}px`;
    if (v.container.style.getPropertyValue('--dbfs-padl') !== padl) v.container.style.setProperty('--dbfs-padl', padl);
  }
}
