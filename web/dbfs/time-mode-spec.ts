/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shape of a time scale (log, super_log, linear, samples).
 *
 * Why: the time-axis code uses each time scale through this one type.
 * Used by: time-mode-*.ts, time-modes.ts.
 */

/** One tick of the time axis: its age in seconds and its label. Why: steps() gives a list of them. */
export interface TimeStep { seconds: number; label: string }

/** A time scale: its HUD label, its grid rule and its ticks. Why: time-axis.ts draws any scale from it. */
export interface TimeModeDescription {
  /** The HUD's sub-title, for example 'LOGARITHMIC'. */
  label: string;
  /** True when the axis has vertical grid lines (only the linear axis). */
  verticalGrid: boolean;
  /** The ticks of the lower axis (seconds ago), with time-of-day labels. */
  steps(spanSeconds: number, formatTimeOfDay: (secondsAgo: number) => string): TimeStep[];
}
