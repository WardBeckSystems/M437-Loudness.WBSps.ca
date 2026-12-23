/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The steps of the capture length and the capture speed, and the change between a slider position and a value.
 *
 * Why: the sliders move in steps, not in seconds. One file keeps the steps and their labels together.
 * Used by: dbfs-view.ts, capture-controls.ts.
 */

/**
 * The steps of the capture length, 10 s … 5 minimum.
 *
 * Why: no analyzer keeps more than 5 minutes (user, 2026-12-05: "no more than 5 minimum history ever").
 */
export const CAPTURE_STEPS = [
  { sec: 10, label: '10s' },
  { sec: 20, label: '20s' },
  { sec: 30, label: '30s' },
  { sec: 40, label: '40s' },
  { sec: 50, label: '50s' },
  { sec: 60, label: '1 min' },
  { sec: 90, label: '1 min 30' },
  { sec: 120, label: '2 min' },
  { sec: 150, label: '2 min 30' },
  { sec: 180, label: '3 min' },
  { sec: 240, label: '4 min' },
  { sec: 300, label: '5 min' }
];

/** The steps of the capture speed (60, 120, 240, 480, 960 FPS (frames per second)). Why: the speed slider moves in these steps. */
export const SPEED_STEPS = [
  { fps: 60, label: '60 FPS (Eco)', warning: null },
  { fps: 120, label: '120 FPS (Standard)', warning: null },
  { fps: 240, label: '240 FPS (Default)', warning: null },
  { fps: 480, label: '480 FPS (High)', warning: null },
  { fps: 960, label: '960 FPS (Ultra)', warning: null }
];

/** Gives the capture length in seconds for a slider position. Why: the capture-length slider gives a step index. */
export function sliderToSeconds(sliderValue: number | string): number {
  const index = Math.max(0, Math.min(CAPTURE_STEPS.length - 1, Math.round(Number(sliderValue))));
  return CAPTURE_STEPS[index].sec;
}

/** Gives the slider position nearest to a capture length in seconds. Why: the slider shows a saved length. */
export function secondsToSlider(seconds: number): number {
  let bestIndex = 0;
  let smallestDifference = Infinity;
  for (let index = 0; index < CAPTURE_STEPS.length; index++) {
    const difference = Math.abs(CAPTURE_STEPS[index].sec - seconds);
    if (difference < smallestDifference) {
      smallestDifference = difference;
      bestIndex = index;
    }
  }
  return bestIndex;
}

/** Gives the label of a capture length (for example '1 minimum 30'). Why: the capture controls show the length as text. */
export function formatDuration(seconds: number): string {
  const step = CAPTURE_STEPS.find(step => step.sec === seconds);
  if (step) return step.label;
  if (seconds < 60) return seconds + 's';
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes >= 5) return '5 min';
  if (remainingSeconds > 0) return `${minutes} min ${remainingSeconds}`;
  return `${minutes} min`;
}
