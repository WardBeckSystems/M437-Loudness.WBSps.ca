/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the LUFS (Loudness Units relative to Full Scale) integrators (ITU-R BS.1770-4): the mean square of each channel.
 *
 * Why: AssemblyScript has no module object. The integrator writes these globals, and processBlock reads them.
 * Used by: integrateLoudness.ts, resetLoudness.ts, the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 * Names: the window (momentary or short-term), the quantity (mean square), then the channel; the XTM's processBlock.ts
 * imports these names, so they change together with it.
 */
/** The momentary mean square of channel L. Why: processBlock gives it to powerToLufs. */
export let momentaryMeanSquareLeft: f64 = 0.0;
/** The momentary mean square of channel R. Why: processBlock gives it to powerToLufs. */
export let momentaryMeanSquareRight: f64 = 0.0;
/** The short-term mean square of channel L. Why: processBlock gives it to powerToLufs. */
export let shortTermMeanSquareLeft: f64 = 0.0;
/** The short-term mean square of channel R. Why: processBlock gives it to powerToLufs. */
export let shortTermMeanSquareRight: f64 = 0.0;
