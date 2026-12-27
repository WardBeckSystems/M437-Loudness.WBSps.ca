/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * K-weighting stage 1 of channel R.
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 */
import { shelfFeedforward0, shelfFeedforward1, shelfFeedforward2, shelfFeedback1, shelfFeedback2, shelfLastInputRight, shelfInputBeforeLastRight, shelfLastOutputRight, shelfOutputBeforeLastRight } from "./state";

/** K-weighting stage 1 (the high shelf) of channel R: one sample in, one sample out. Why: processBlock filters each sample before the LUFS (Loudness Units relative to Full Scale) integrator. */
// @ts-ignore: decorator
@inline
export function weightingShelfRight(input: f64): f64 {
  const output: f64 = shelfFeedforward0 * input + shelfFeedforward1 * shelfLastInputRight + shelfFeedforward2 * shelfInputBeforeLastRight - shelfFeedback1 * shelfLastOutputRight - shelfFeedback2 * shelfOutputBeforeLastRight;
  shelfInputBeforeLastRight = shelfLastInputRight; shelfLastInputRight = input;
  shelfOutputBeforeLastRight = shelfLastOutputRight; shelfLastOutputRight = output;
  return output;
}
