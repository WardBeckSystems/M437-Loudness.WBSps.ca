/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The super transient log time scale: a steep beta warp (beta = 60) that shows much detail of the recent history.
 *
 * Why: one time scale in each file, so that a new scale is a new file. Used by: time-modes.ts.
 */
import type { TimeModeDescription } from './time-mode-spec';

/** The SUPER TRANSIENT LOG time scale: 6 ticks, no vertical grid lines. Why: timeModeDescription gives it for 'super_log'. */
export const TIME_MODE_SUPER_LOG: TimeModeDescription = {
  label: 'SUPER TRANSIENT LOG',
  verticalGrid: false,
  steps: (spanSeconds, formatTimeOfDay) => [
    { seconds: spanSeconds,        label: formatTimeOfDay(spanSeconds) },
    { seconds: spanSeconds * 0.4,  label: formatTimeOfDay(spanSeconds * 0.4) },
    { seconds: spanSeconds * 0.15, label: formatTimeOfDay(spanSeconds * 0.15) },
    { seconds: spanSeconds * 0.04, label: formatTimeOfDay(spanSeconds * 0.04) },
    { seconds: spanSeconds * 0.01, label: formatTimeOfDay(spanSeconds * 0.01) },
    { seconds: 0.0,           label: formatTimeOfDay(0) }
  ]
};
