/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The coefficients of the ITU-R BS.1770-4 K-weighting filters and the filter state of each channel.
 *
 * Why: AssemblyScript has no module object. The filter functions read and write these globals.
 * Used by: initialiseBs1770Filters.ts, weightingShelfLeft.ts, weightingShelfRight.ts, weightingHighPassLeft.ts, weightingHighPassRight.ts.
 * Names: feedforward 0 … 2 and feedback 1, 2 are the biquad coefficients; the last input and the input before it,
 * the last output and the output before it are the state of each channel.
 */

// Stage 1 (the high shelf). The default values are the coefficients for 48 kHz.
/** Shelf coefficient b0. Why: the filter uses it before initialiseBs1770Filters runs. */
export let shelfFeedforward0: f64 = 1.53512485958697;
/** Shelf coefficient b1. Why: see shelfFeedforward0. */
export let shelfFeedforward1: f64 = -2.69169618940638;
/** Shelf coefficient b2. Why: see shelfFeedforward0. */
export let shelfFeedforward2: f64 = 1.19839281085285;
/** Shelf coefficient a1. Why: see shelfFeedforward0. */
export let shelfFeedback1: f64 = -1.69065929318241;
/** Shelf coefficient a2. Why: see shelfFeedforward0. */
export let shelfFeedback2: f64 = 0.73248077421585;

export let shelfLastInputLeft: f64 = 0.0;
export let shelfInputBeforeLastLeft: f64 = 0.0;
export let shelfLastOutputLeft: f64 = 0.0;
export let shelfOutputBeforeLastLeft: f64 = 0.0;

export let shelfLastInputRight: f64 = 0.0;
export let shelfInputBeforeLastRight: f64 = 0.0;
export let shelfLastOutputRight: f64 = 0.0;
export let shelfOutputBeforeLastRight: f64 = 0.0;

// Stage 2 (the RLB (Revised Low-frequency B-weighting) high pass).
/** High-pass coefficient b0. Why: the filter uses it before initialiseBs1770Filters runs. */
export let highPassFeedforward0: f64 = 1.0;
/** High-pass coefficient b1. Why: see highPassFeedforward0. */
export let highPassFeedforward1: f64 = -2.0;
/** High-pass coefficient b2. Why: see highPassFeedforward0. */
export let highPassFeedforward2: f64 = 1.0;
/** High-pass coefficient a1. Why: see highPassFeedforward0. */
export let highPassFeedback1: f64 = -1.99004745483398;
/** High-pass coefficient a2. Why: see highPassFeedforward0. */
export let highPassFeedback2: f64 = 0.99007225036621;

export let highPassLastInputLeft: f64 = 0.0;
export let highPassInputBeforeLastLeft: f64 = 0.0;
export let highPassLastOutputLeft: f64 = 0.0;
export let highPassOutputBeforeLastLeft: f64 = 0.0;

export let highPassLastInputRight: f64 = 0.0;
export let highPassInputBeforeLastRight: f64 = 0.0;
export let highPassLastOutputRight: f64 = 0.0;
export let highPassOutputBeforeLastRight: f64 = 0.0;
