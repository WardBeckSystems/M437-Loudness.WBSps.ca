/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SAMPLES time scale: the scope shows the audio samples. sample-scope.ts draws the axis.
 *
 * Why: one time scale in each file, so that a new scale is a new file. Used by: time-modes.ts.
 */
import type { TimeModeDescription } from './time-mode-spec';

/** The SAMPLES time scale. It has no ticks of its own. Why: timeModeSpec gives it for 'samples'. */
export const TIME_MODE_SAMPLES: TimeModeDescription = {
  label: 'SAMPLES',
  verticalGrid: true,
  steps: () => [],
};
