/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The linear time scale: the time of day on the lower axis, with ticks at equal distances.
 *
 * Why: one time scale in each file, so that a new scale is a new file. Used by: time-modes.ts.
 */
import type { TimeModeDescription, TimeStep } from './time-mode-spec';

/** The LINEAR time scale: 6 ticks at equal distances, with vertical grid lines. Why: timeModeDescription gives it for 'linear'. */
export const TIME_MODE_LINEAR: TimeModeDescription = {
  label: 'LINEAR',
  verticalGrid: true,
  steps: (spanSeconds, formatTimeOfDay) => {
    const timeSteps: TimeStep[] = [];
    const step = spanSeconds / 5;
    for (let seconds = spanSeconds; seconds > 0.01; seconds -= step) {
      timeSteps.push({ seconds: seconds, label: formatTimeOfDay(seconds) });
    }
    timeSteps.push({ seconds: 0.0, label: formatTimeOfDay(0) });
    return timeSteps;
  }
};
