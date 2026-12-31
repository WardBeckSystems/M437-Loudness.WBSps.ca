/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The design values of the ITU-R BS.1770-4 K-weighting filters.
 *
 * Why: initialiseBs1770Filters calculates the coefficients from these values for each sample rate.
 * Used by: initialiseBs1770Filters.ts.
 */

// The values are the analog forms of the recommendation's two 48 kHz filters, the same as in rust/src/kweight.rs.
// At 48 kHz they give the coefficients of BS.1770-4 tables 1 and 2 (test/check-k-weighting.mjs).
// Stage 1: the high shelf.
/** The frequency of the shelf, in hertz. Why: it gives the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_SHELF_FREQUENCY_HERTZ: f64 = 1681.974450955533;
/** The gain of the shelf, in decibels. Why: it gives the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_SHELF_GAIN_DECIBELS: f64 = 3.999843853973347;
/** The quality factor of the shelf. Why: it gives the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_SHELF_QUALITY_FACTOR: f64 = 0.7071752369554196;
/** The exponent that gives the band gain from the high gain. Why: it makes the shelf match the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_SHELF_BAND_GAIN_EXPONENT: f64 = 0.4996667741545416;

// Stage 2: the RLB (Revised Low-frequency B-weighting) high pass.
/** The frequency of the RLB high pass, in hertz. Why: it gives the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_HIGH_PASS_FREQUENCY_HERTZ: f64 = 38.13547087602444;
/** The quality factor of the RLB high pass. Why: it gives the BS.1770 coefficients at 48 kHz. */
export const WEIGHTING_HIGH_PASS_QUALITY_FACTOR: f64 = 0.5003270373238773;
