/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The logarithmic time scale (the default): more room for the recent history.
 *
 * Why: one time scale in each file, so that a new scale is a new file. Used by: time-modes.ts.
 */
import type { TimeModeDescription } from './time-mode-spec';

/** The LOGARITHMIC time scale: 6 ticks, no vertical grid lines. Why: timeModeDescription gives it for 'log'. */
export const TIME_MODE_LOG: TimeModeDescription = {
  label: 'LOGARITHMIC',
  verticalGrid: false,
  steps: (spanSeconds, formatTimeOfDay) => [
    { seconds: spanSeconds,        label: formatTimeOfDay(spanSeconds) },
    { seconds: spanSeconds * 0.6,  label: formatTimeOfDay(spanSeconds * 0.6) },
    { seconds: spanSeconds * 0.3,  label: formatTimeOfDay(spanSeconds * 0.3) },
    { seconds: spanSeconds * 0.15, label: formatTimeOfDay(spanSeconds * 0.15) },
    { seconds: spanSeconds * 0.05, label: formatTimeOfDay(spanSeconds * 0.05) },
    { seconds: 0.0,           label: formatTimeOfDay(0) }
  ]
};
