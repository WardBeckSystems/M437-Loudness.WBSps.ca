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
export function setDocked(view: DbfsView, docked: boolean): void {
  view.isDocked = !!docked;
  try {
    localStorage.setItem('xtm_hud_docked', view.isDocked ? 'true' : 'false');
  } catch (_) {}

  const dockHudCheckbox = document.getElementById('chkDockHud') as HTMLInputElement | null;
  if (dockHudCheckbox) dockHudCheckbox.checked = view.isDocked;

  if (view.dockButton) {
    view.dockButton.title = view.isDocked ? 'Undock to auto-hiding floating HUD' : 'Pin / Dock HUD in scope';
    view.dockButton.innerHTML = view.isDocked ? ICON_UNDOCK : ICON_DOCK;
  }

  if (view.hudElement) {
    if (view.isDocked) {
      view.hudElement.classList.add('docked');
      view.hudElement.style.display = view.showHoverTelemetry ? 'flex' : 'none';
    } else {
      view.hudElement.classList.remove('docked');
      view.hudElement.style.display = view.showHoverTelemetry ? '' : 'none';
    }
  }
}

/** Sets the log warp (beta, minimum 1). Why: the log-warp select changes how much room the recent history gets. */
export function setBeta(view: DbfsView, beta: number): void {
  view.beta = Math.max(1, beta);
  view.logBetaDenominator = Math.log(1 + view.beta);
  view.graphDirty = true;
}

/** Sets the time scale and updates its keys. SUPER LOG also sets beta to 60. Why: the time-scale keys and the select call it. */
export function setTimeMode(view: DbfsView, mode: TimeScaleMode): void {
  view.timeMode = mode;
  view.graphDirty = true;
  const logButton = document.getElementById('btnScopeLog');
  const superLogButton = document.getElementById('btnScopeSuperLog');
  const linearButton = document.getElementById('btnScopeLin');
  const samplesButton = document.getElementById('btnScopeSamples');
  const logOptionRow = document.getElementById('scopeLogOptionsRow');
  if (logButton && linearButton) {
    logButton.classList.toggle('active', mode === 'log');
    if (superLogButton) superLogButton.classList.toggle('active', mode === 'super_log');
    linearButton.classList.toggle('active', mode === 'lin');
    if (samplesButton) samplesButton.classList.toggle('active', mode === 'samples');
  }
  if (mode === 'super_log') {
    view.setBeta(60);
    const warpSelector = document.getElementById('selectScopeLogWarp') as HTMLSelectElement | null;
    if (warpSelector) warpSelector.value = '60';
  }
  if (logOptionRow) {
    logOptionRow.style.display = (mode === 'log' || mode === 'super_log') ? 'flex' : 'none';
  }
}

/** Sets the capture length (1 s … the maximum.) and updates its slider and label. Why: the length slider and a saved configuration call it. */
export function setCaptureLength(view: DbfsView, seconds: number): void {
  view.captureLength = Math.max(1, Math.min(view.maximumCaptureSeconds || 300, seconds));
  const lengthValue = document.getElementById('scopeLengthVal');
  const lengthSlider = document.getElementById('scopeLengthSlider') as HTMLInputElement | null;
  if (lengthValue) lengthValue.textContent = view.formatDuration(view.captureLength);
  if (lengthSlider) lengthSlider.value = String(view.secondsToSlider(view.captureLength));
  view.graphDirty = true;
}

/**
 * Sizes the canvases to the scope's box (maximum 2 device pixels for each CSS (Cascading Style Sheets) pixel). Why: a resize must not stretch the graph.
 * box: the wrapper's size in CSS pixels from the ResizeObserver; without it, this function measures the wrapper.
 */
export function handleResize(view: DbfsView, box?: { width: number; height: number }): void {
  if (!view.canvas || !view.canvas.parentElement) return;
  const bounds = box ?? view.canvas.parentElement.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(bounds.width * pixelRatio);
  const height = Math.round(bounds.height * pixelRatio);
  if (width > 0 && height > 0 && (view.canvas.width !== width || view.canvas.height !== height)) {
    view.canvas.width = width;
    view.canvas.height = height;
    view.width = width;
    view.height = height;
    view.devicePixelRatio = pixelRatio;
    if (!view.graphCanvas) {
      view.graphCanvas = document.createElement('canvas');
    }
    view.graphCanvas.width = width;
    view.graphCanvas.height = height;
    view.graphContext = view.graphCanvas.getContext('2d', { alpha: true });
    view.graphDirty = true;
  }
  // Make the SCALE module as wide as the margin of the scale (dbfs-modules.css).
  // Write the value only when it changed: each write dirties the page's style, and the observer calls this often (XTM.WBSps.ca#98).
  if (view.width > 0 && view.container) {
    const padl = `${computeLayout(view).paddingLeft / (view.devicePixelRatio || 1)}px`;
    if (view.container.style.getPropertyValue('--dbfs-padl') !== padl) view.container.style.setProperty('--dbfs-padl', padl);
  }
}
