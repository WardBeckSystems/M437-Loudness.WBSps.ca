/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The reset of the LUFS (Loudness Units relative to Full Scale) integrators.
 *
 * Why: one function in each file (the rule of this assembly/ folder). The XTM (Ward-Beck XTM console) assembly/index.ts exports it from the
 * WebAssembly module.
 */
import { momentaryMeanSquareLeft, momentaryMeanSquareRight, shortTermMeanSquareLeft, shortTermMeanSquareRight } from "./state";

/** Sets the four mean squares to 0. Why: the page calls it when the source changes, so that old audio does not show. */
export function resetLoudness(): void {
  momentaryMeanSquareLeft = 0.0;
  momentaryMeanSquareRight = 0.0;
  shortTermMeanSquareLeft = 0.0;
  shortTermMeanSquareRight = 0.0;
}
