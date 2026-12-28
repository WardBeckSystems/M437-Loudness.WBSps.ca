/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LUFS (Loudness Units relative to Full Scale) integrator: one block into the momentary and the short-term mean squares.
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 */
import { LUFS_MOMENTARY_TIME_CONSTANT_SECONDS, LUFS_SHORT_TERM_TIME_CONSTANT_SECONDS } from "./constants";
import { momentaryMeanSquareLeft, momentaryMeanSquareRight, shortTermMeanSquareLeft, shortTermMeanSquareRight } from "./state";

/**
 * Adds the K-weighted mean squares of one block to the momentary and the short-term integrators.
 *
 * Why: processBlock calls it once for each block. Without a signal, the integrators fall smoothly to 0.
 */
// @ts-ignore: decorator
@inline
export function integrateLoudness(meanSquareLeft: f64, meanSquareRight: f64, blockSeconds: f64, hasSignal: boolean): void {
  const momentarySmoothing: f64 = 1.0 - Math.exp(-blockSeconds / LUFS_MOMENTARY_TIME_CONSTANT_SECONDS);
  const shortTermSmoothing: f64 = 1.0 - Math.exp(-blockSeconds / LUFS_SHORT_TERM_TIME_CONSTANT_SECONDS);

  if (hasSignal) {
    momentaryMeanSquareLeft += momentarySmoothing * (meanSquareLeft - momentaryMeanSquareLeft);
    momentaryMeanSquareRight += momentarySmoothing * (meanSquareRight - momentaryMeanSquareRight);

    shortTermMeanSquareLeft += shortTermSmoothing * (meanSquareLeft - shortTermMeanSquareLeft);
    shortTermMeanSquareRight += shortTermSmoothing * (meanSquareRight - shortTermMeanSquareRight);
  } else {
    // During silence, the values fall smoothly to 0.
    momentaryMeanSquareLeft += momentarySmoothing * (0.0 - momentaryMeanSquareLeft);
    momentaryMeanSquareRight += momentarySmoothing * (0.0 - momentaryMeanSquareRight);

    shortTermMeanSquareLeft += shortTermSmoothing * (0.0 - shortTermMeanSquareLeft);
    shortTermMeanSquareRight += shortTermSmoothing * (0.0 - shortTermMeanSquareRight);
  }
}
