/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lookup of a time scale, and the helpers that each time scale uses.
 *
 * Why: the drawing files ask for a scale by its mode name. Used by: time-axis.ts, trace-window.ts, hud-readout.ts.
 */
import type { TimeScaleMode } from '../../../src/types/telemetry';
import type { TimeModeDescription } from './time-mode-spec';
import { TIME_MODE_LOG } from './time-mode-log';
import { TIME_MODE_SUPER_LOG } from './time-mode-super-log';
import { TIME_MODE_LINEAR } from './time-mode-lin';
import { TIME_MODE_SAMPLES } from './time-mode-samples';

/** Gives the time scale of a mode. A mode that is not known uses the linear scale. Why: the axis and the HUD need the scale's ticks, label and grid rule. */
export function timeModeDescription(mode: TimeScaleMode): TimeModeDescription {
  if (mode === 'super_log') return TIME_MODE_SUPER_LOG;
  if (mode === 'log') return TIME_MODE_LOG;
  if (mode === 'samples') return TIME_MODE_SAMPLES;
  return TIME_MODE_LINEAR;
}

/** Gives true when x has the beta log warp ('log' and 'super_log'). Why: the age-to-x calculation is different for warped modes. */
export function isWarpedMode(mode: TimeScaleMode): boolean {
  return mode === 'log' || mode === 'super_log';
}

/** Gives the time of day secondsAgo seconds ago (for example 21:15:30). Why: the axis labels show the time of day (requirement 56). */
export function formatTimeOfDay(secondsAgo: number): string {
  const date = new Date(Date.now() - secondsAgo * 1000);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${ss}`;
}
