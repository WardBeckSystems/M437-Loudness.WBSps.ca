/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ITU-R BS.1770 K-weighting filter in JavaScript: stage 1 (the high shelf) and stage 2 (the RLB (Revised Low-frequency B-weighting) high pass).
 *
 * Why: the XTM (Ward-Beck XTM console) uses this filter when the WebAssembly DSP (Digital Signal Processing) is not loaded. It is a separate file because the
 * coefficients and the filter steps are one job; loudness.ts does the integration.
 * Used by: the XTM src/audio/engine/coefficients.ts and src/audio/engine/js-levels.ts.
 */

import type { XtmAudioEngine } from '../../../src/audio/audio-engine';
import type { BiquadState } from '../../../src/audio/engine/types';

/**
 * Calculates the K-weighting coefficients for the given sample rate and writes them into the engine.
 *
 * Why: the coefficients change with the sample rate. The engine calls it when the audio context starts.
 */
export function computeLoudnessWeightingCoefficients(engine: XtmAudioEngine, sampleRate: number): void {
  // The same values as assembly/kweighting/constants.ts and rust/src/kweight.rs: the BS.1770-4 filters at 48 kHz.
  const shelfGainDecibels = 3.999843853973347;
  const shelfCornerFrequency = 1681.974450955533;
  const shelfQualityFactor = 0.7071752369554196;
  const shelfGain = Math.pow(10, shelfGainDecibels / 20);
  const shelfBandGain = Math.pow(shelfGain, 0.4996667741545416);
  const shelfWarpedFrequency = Math.tan(Math.PI * shelfCornerFrequency / sampleRate);
  const shelfWarpedSquare = shelfWarpedFrequency * shelfWarpedFrequency;
  const shelfDamping = shelfWarpedFrequency / shelfQualityFactor;
  const shelfNormaliser = 1 + shelfDamping + shelfWarpedSquare;
  engine.shelfFilterFeedforward0 = (shelfGain + shelfBandGain * shelfDamping + shelfWarpedSquare) / shelfNormaliser;
  engine.shelfFilterFeedforward1 = 2 * (shelfWarpedSquare - shelfGain) / shelfNormaliser;
  engine.shelfFilterFeedforward2 = (shelfGain - shelfBandGain * shelfDamping + shelfWarpedSquare) / shelfNormaliser;
  engine.shelfFilterFeedback1 = 2 * (shelfWarpedSquare - 1) / shelfNormaliser;
  engine.shelfFilterFeedback2 = (1 - shelfDamping + shelfWarpedSquare) / shelfNormaliser;

  const highPassCornerFrequency = 38.13547087602444;
  const highPassQuality = 0.5003270373238773;
  const highPassWarpedFrequency = Math.tan(Math.PI * highPassCornerFrequency / sampleRate);
  const highPassWarpedSquare = highPassWarpedFrequency * highPassWarpedFrequency;
  const highPassNormaliser = 1 + (highPassWarpedFrequency / highPassQuality) + highPassWarpedSquare;
  // Not divided by the normaliser: BS.1770 table 2 gives 1, -2, 1, and its -0.691 decibels offset counts on that.
  engine.highPassFilterFeedforward0 = 1;
  engine.highPassFilterFeedforward1 = -2;
  engine.highPassFilterFeedforward2 = 1;
  engine.highPassFilterFeedback1 = 2 * (highPassWarpedSquare - 1) / highPassNormaliser;
  engine.highPassFilterFeedback2 = (1 - (highPassWarpedFrequency / highPassQuality) + highPassWarpedSquare) / highPassNormaliser;
}

/** Filters one sample through K-weighting stage 1 (the high shelf). Why: js-levels filters each sample before the LUFS (Loudness Units relative to Full Scale) integrator. */
export function shelfFilterStep(engine: XtmAudioEngine, state: BiquadState, sample: number): number {
  const filtered = engine.shelfFilterFeedforward0 * sample + engine.shelfFilterFeedforward1 * state.x1 + engine.shelfFilterFeedforward2 * state.x2 - engine.shelfFilterFeedback1 * state.y1 - engine.shelfFilterFeedback2 * state.y2;
  state.x2 = state.x1; state.x1 = sample;
  state.y2 = state.y1; state.y1 = filtered;
  return filtered;
}

/** Filters one sample through K-weighting stage 2 (the RLB high pass). Why: the second stage of the BS.1770 filter. */
export function highPassFilterStep(engine: XtmAudioEngine, state: BiquadState, sample: number): number {
  const filtered = engine.highPassFilterFeedforward0 * sample + engine.highPassFilterFeedforward1 * state.x1 + engine.highPassFilterFeedforward2 * state.x2 - engine.highPassFilterFeedback1 * state.y1 - engine.highPassFilterFeedback2 * state.y2;
  state.x2 = state.x1; state.x1 = sample;
  state.y2 = state.y1; state.y1 = filtered;
  return filtered;
}
