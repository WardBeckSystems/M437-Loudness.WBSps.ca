/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The display options in the settings drawer: the waveform fade, the 0 dBFS line, the hover HUD, the dock, the
 * cursor line and the phase.
 *
 * Why: these controls change only the display, not the capture. Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';

/** Connects the fade checkbox and the fade slider; 100 % turns the fade off. Why: the two controls set the same state. */
function bindFade(view: DbfsView): void {
  const fadeCheckbox = document.getElementById('chkEnableFade') as HTMLInputElement | null;
  const fadeCheckboxLabel = document.getElementById('chkEnableFadeLabel');
  const hfFadeSlider = document.getElementById('hfFadeSlider') as HTMLInputElement | null;
  const fadeValue = (document.getElementById('hfFadeVal') as HTMLElement | null);

  const updateFadeUI = () => {
    const isFull = !view.enableFade || view.hfFadeDistance >= 100;
    if (fadeCheckbox) {
      fadeCheckbox.checked = view.enableFade;
    }
    if (fadeCheckboxLabel) {
      fadeCheckboxLabel.textContent = isFull ? 'Off (Full View)' : 'On (Fading)';
    }
    if (fadeValue) {
      fadeValue.textContent = isFull ? '100% (Full View)' : (view.hfFadeDistance + '%');
    }
    if (hfFadeSlider) {
      hfFadeSlider.value = String(view.hfFadeDistance);
    }
  };

  if (fadeCheckbox) {
    fadeCheckbox.addEventListener('change', (domEvent: any) => {
      view.enableFade = domEvent.target.checked;
      if (!view.enableFade) {
        view.hfFadeDistance = 100;
      } else if (view.hfFadeDistance >= 100) {
        view.hfFadeDistance = 50;
      }
      updateFadeUI();
    });
  }

  if (hfFadeSlider) {
    hfFadeSlider.addEventListener('input', (domEvent: any) => {
      view.hfFadeDistance = parseFloat(domEvent.target.value);
      if (view.hfFadeDistance >= 100) {
        view.enableFade = false;
      } else {
        view.enableFade = true;
      }
      updateFadeUI();
    });
  }
  updateFadeUI();
}

/** Connects each display option. Why: initialiseCanvas calls it once. */
export function bindDisplayOptions(view: DbfsView): void {
  bindFade(view);

  const zeroDbfsLineCheckbox = document.getElementById('chk0DbfsLine') as HTMLInputElement | null;
  if (zeroDbfsLineCheckbox) {
    zeroDbfsLineCheckbox.checked = view.show0DbfsLine;
    zeroDbfsLineCheckbox.addEventListener('change', (domEvent: any) => {
      view.show0DbfsLine = domEvent.target.checked;
      localStorage.setItem('xtm_scope_show_0dbfs', String(view.show0DbfsLine));
      view.graphDirty = true;
    });
  }

  const captionsCheckbox = document.getElementById('chkCaptions') as HTMLInputElement | null;
  if (captionsCheckbox) {
    captionsCheckbox.checked = view.showCaptions;
    captionsCheckbox.addEventListener('change', () => {
      view.showCaptions = captionsCheckbox.checked;
      localStorage.setItem('xtm_scope_show_captions', String(view.showCaptions));
    });
  }

  const hoverTelemetryCheckbox = document.getElementById('chkHoverTelemetry') as HTMLInputElement | null;
  if (hoverTelemetryCheckbox) {
    hoverTelemetryCheckbox.checked = view.showHoverTelemetry;
    hoverTelemetryCheckbox.addEventListener('change', (domEvent: any) => {
      view.showHoverTelemetry = domEvent.target.checked;
      if (view.isDocked) {
        if (view.hudElement) view.hudElement.style.display = view.showHoverTelemetry ? 'flex' : 'none';
      } else {
        if (view.hudElement) view.hudElement.style.display = view.showHoverTelemetry ? '' : 'none';
      }
    });
  }

  const dockHudCheckbox = document.getElementById('chkDockHud') as HTMLInputElement | null;
  if (dockHudCheckbox) {
    dockHudCheckbox.checked = view.isDocked;
    dockHudCheckbox.addEventListener('change', (domEvent: any) => {
      view.setDocked(domEvent.target.checked);
    });
  }

  if (view.dockButton) {
    view.dockButton.addEventListener('click', (domEvent: any) => {
      domEvent.stopPropagation();
      view.setDocked(!view.isDocked);
    });
  }

  const cursorTraceCheckbox = document.getElementById('chkCursorTrace') as HTMLInputElement | null;
  if (cursorTraceCheckbox) {
    cursorTraceCheckbox.checked = view.showCursorTrace;
    cursorTraceCheckbox.addEventListener('change', (domEvent: any) => {
      view.showCursorTrace = domEvent.target.checked;
    });
  }

  const phasePlotCheckbox = document.getElementById('chkPhasePlot') as HTMLInputElement | null;
  if (phasePlotCheckbox) {
    phasePlotCheckbox.checked = view.plotPhase;
    phasePlotCheckbox.addEventListener('change', (domEvent: any) => {
      view.plotPhase = domEvent.target.checked;
    });
  }
}
