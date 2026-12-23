/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The capture controls in the settings drawer: the time-scale keys, the capture length, CLEAR and the capture speed.
 *
 * Why: these controls change the capture, not the display. Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { TimeScaleMode } from '../../../src/types/telemetry';
import { CAPTURE_STEPS, SPEED_STEPS } from './capture-steps';

/** Connects the time-scale keys, the length and speed sliders and CLEAR. Why: initialiseCanvas calls it once. */
export function bindCaptureControls(view: DbfsView): void {
  const logButton = document.getElementById('btnScopeLog');
  const superLogButton = document.getElementById('btnScopeSuperLog');
  const linearButton = document.getElementById('btnScopeLin');
  const samplesButton = document.getElementById('btnScopeSamples');
  const lengthSlider = document.getElementById('scopeLengthSlider') as HTMLInputElement | null;
  const lengthValue = document.getElementById('scopeLengthVal');
  const clearButton = document.getElementById('btnScopeClear');
  const speedSlider = document.getElementById('scopeSpeedSlider') as HTMLInputElement | null;
  const speedValue = document.getElementById('scopeSpeedVal');

  const pick = (mode: TimeScaleMode) => () => {
    view.setTimeMode(mode);
    if (view.onTimeModeChange) view.onTimeModeChange(mode);
  };
  if (logButton && linearButton) {
    logButton.addEventListener('click', pick('log'));
    if (superLogButton) superLogButton.addEventListener('click', pick('super_log'));
    linearButton.addEventListener('click', pick('lin'));
    if (samplesButton) samplesButton.addEventListener('click', pick('samples'));
  }

  if (lengthSlider) {
    lengthSlider.min = '0';
    lengthSlider.max = String(CAPTURE_STEPS.length - 1);
    lengthSlider.step = '1';
    lengthSlider.value = String(view.secondsToSlider(view.captureLength));
    if (lengthValue) lengthValue.textContent = view.formatDuration(view.captureLength);
    lengthSlider.addEventListener('input', (domEvent: any) => {
      const sliderPosition = parseFloat(domEvent.target.value);
      view.captureLength = view.sliderToSeconds(sliderPosition);
      if (lengthValue) lengthValue.textContent = view.formatDuration(view.captureLength);
    });
  }

  if (clearButton) {
    clearButton.addEventListener('click', () => {
      view.clear();
      if (view.onClear) view.onClear();
    });
  }

  if (speedSlider) {
    speedSlider.min = '0';
    speedSlider.max = String(SPEED_STEPS.length - 1);
    speedSlider.step = '1';
    let initialIndex = SPEED_STEPS.findIndex(step => step.fps === view.captureSpeed);
    if (initialIndex < 0) initialIndex = 2; // The default is 240 FPS (frames per second).
    speedSlider.value = String(initialIndex);
    if (speedValue) speedValue.textContent = SPEED_STEPS[initialIndex].label;

    const warningBox = document.getElementById('scopeSpeedWarning');
    const warningText = document.getElementById('scopeSpeedWarningText');

    speedSlider.addEventListener('input', (domEvent: any) => {
      const index = Math.max(0, Math.min(SPEED_STEPS.length - 1, parseInt(domEvent.target.value, 10)));
      const step = SPEED_STEPS[index];
      if (view.captureSpeed !== step.fps) {
        view.captureSpeed = step.fps;
        // Make the ring buffers again for the new speed (maxCaptureSec long). The old history goes.
        view.resizeBuffer(Math.round(view.maximumCaptureSeconds * view.captureSpeed));
      }
      if (speedValue) speedValue.textContent = step.label;

      if (step.warning) {
        if (warningBox && warningText) {
          warningText.textContent = '⚠️ ' + step.warning;
          warningBox.style.display = 'block';
        }
      } else if (warningBox) {
        warningBox.style.display = 'none';
      }
    });
  }
}
