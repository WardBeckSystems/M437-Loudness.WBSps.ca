/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * K-weighting stage 1 of channel L.
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 */
import { shelfFeedforward0, shelfFeedforward1, shelfFeedforward2, shelfFeedback1, shelfFeedback2, shelfLastInputLeft, shelfInputBeforeLastLeft, shelfLastOutputLeft, shelfOutputBeforeLastLeft } from "./state";

/** K-weighting stage 1 (the high shelf) of channel L: one sample in, one sample out. Why: processBlock filters each sample before the LUFS (Loudness Units relative to Full Scale) integrator. */
// @ts-ignore: decorator
@inline
export function weightingShelfLeft(input: f64): f64 {
  const output: f64 = shelfFeedforward0 * input + shelfFeedforward1 * shelfLastInputLeft + shelfFeedforward2 * shelfInputBeforeLastLeft - shelfFeedback1 * shelfLastOutputLeft - shelfFeedback2 * shelfOutputBeforeLastLeft;
  shelfInputBeforeLastLeft = shelfLastInputLeft; shelfLastInputLeft = input;
  shelfOutputBeforeLastLeft = shelfLastOutputLeft; shelfLastOutputLeft = output;
  return output;
}
