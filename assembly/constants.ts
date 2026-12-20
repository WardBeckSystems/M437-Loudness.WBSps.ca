/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LUFS (Loudness Units relative to Full Scale) integration windows and the LUFS scale (ITU-R BS.1770-4 /
 * EBU (European Broadcasting Union) R128).
 *
 * Why: the integrator and the LUFS conversion use the same numbers. One file keeps them the same.
 * Used by: integrateLoudness.ts, powerToLufs.ts.
 */
/** The time constant of the momentary loudness, in seconds (400 milliseconds). Why: EBU R128 sets the momentary window to 400 milliseconds. */
export const LUFS_MOMENTARY_TIME_CONSTANT_SECONDS: f64 = 0.400;
/** The time constant of the short-term loudness, in seconds (3 seconds). Why: EBU R128 sets the short-term window to 3 seconds. */
export const LUFS_SHORT_TERM_TIME_CONSTANT_SECONDS: f64 = 3.000;
/** The BS.1770 offset, in decibels. Why: BS.1770 adds −0.691 decibels to the K-weighted power to give LUFS. */
export const LUFS_OFFSET: f64 = -0.691;
/** The lowest LUFS value that the meter shows. Why: log10 of silence has no limit. */
export const LUFS_FLOOR: f64 = -70.0;
/** The power below which the meter shows LUFS_FLOOR. Why: it stops log10 of 0. */
export const LUFS_POWER_GATE: f64 = 1e-12;
