/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The options of the dBFS scope: the loudness reset, the log warp and the time scale.
 *
 * Why: these controls are in the settings drawer, not in the scope. A separate file connects them to the view.
 * Used by: the XTM (Ward-Beck XTM console) src/app.ts.
 */

import { type AppContext, saveApplicationConfiguration } from '../../../src/app/app-context';

/** Connects the scope's CLEAR, the log-warp select and the time-scale select to the dBFS view. Why: app.ts calls it once at start. */
export function initialiseScopeOptions(context: AppContext): void {
  const { audio, dbfsView } = context;

  if (dbfsView) {
    dbfsView.audioEngine = audio;
    dbfsView.onClear = () => {
      audio.resetLoudness();
    };
  }

  const selectScopeLogWarp = document.getElementById('selectScopeLogWarp') as HTMLSelectElement | null;
  if (selectScopeLogWarp && dbfsView) {
    selectScopeLogWarp.addEventListener('change', (domEvent: any) => {
      dbfsView.setBeta(parseFloat(domEvent.target.value));
    });
  }

  const selectTimeScale = document.getElementById('selectTimeScale') as HTMLSelectElement | null;
  if (selectTimeScale && dbfsView) {
    selectTimeScale.value = dbfsView.timeMode;
    selectTimeScale.addEventListener('change', (domEvent: any) => {
      dbfsView.setTimeMode(domEvent.target.value);
    });
    dbfsView.onTimeModeChange = (mode) => {
      selectTimeScale.value = mode;
      saveApplicationConfiguration(context);
    };
  }
}
