/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * K-weighting stage 2 of channel R.
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 */
import { highPassFeedforward0, highPassFeedforward1, highPassFeedforward2, highPassFeedback1, highPassFeedback2, highPassLastInputRight, highPassInputBeforeLastRight, highPassLastOutputRight, highPassOutputBeforeLastRight } from "./state";

/** K-weighting stage 2 (the RLB (Revised Low-frequency B-weighting) high pass) of channel R: one sample in, one sample out. Why: processBlock filters each sample before the LUFS (Loudness Units relative to Full Scale) integrator. */
// @ts-ignore: decorator
@inline
export function weightingHighPassRight(input: f64): f64 {
  const output: f64 = highPassFeedforward0 * input + highPassFeedforward1 * highPassLastInputRight + highPassFeedforward2 * highPassInputBeforeLastRight - highPassFeedback1 * highPassLastOutputRight - highPassFeedback2 * highPassOutputBeforeLastRight;
  highPassInputBeforeLastRight = highPassLastInputRight; highPassLastInputRight = input;
  highPassOutputBeforeLastRight = highPassLastOutputRight; highPassLastOutputRight = output;
  return output;
}
