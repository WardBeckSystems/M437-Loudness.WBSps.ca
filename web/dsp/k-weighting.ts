/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ITU-R BS.1770 K-weighting filter in JavaScript: stage 1 (the high shelf) and stage 2 (the RLB (Revised Low-frequency B-weighting) high pass).
 *
 * Why: the coefficients and the filter steps are one job; loudness.ts does the integration.
 * Used by: loudness.ts.
 */

/** The coefficients of one biquad: feedforward 0, 1, 2, then feedback 1, 2. */
export type BiquadCoefficients = [number, number, number, number, number];

/** Gives the K-weighting coefficients of the two stages for the sample rate. Why: the coefficients change with the sample rate. */
export function weightingCoefficients(sampleRate: number): [BiquadCoefficients, BiquadCoefficients] {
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
  const shelfFilterFeedforward0 = (shelfGain + shelfBandGain * shelfDamping + shelfWarpedSquare) / shelfNormaliser;
  const shelfFilterFeedforward1 = 2 * (shelfWarpedSquare - shelfGain) / shelfNormaliser;
  const shelfFilterFeedforward2 = (shelfGain - shelfBandGain * shelfDamping + shelfWarpedSquare) / shelfNormaliser;
  const shelfFilterFeedback1 = 2 * (shelfWarpedSquare - 1) / shelfNormaliser;
  const shelfFilterFeedback2 = (1 - shelfDamping + shelfWarpedSquare) / shelfNormaliser;

  const highPassCornerFrequency = 38.13547087602444;
  const highPassQuality = 0.5003270373238773;
  const highPassWarpedFrequency = Math.tan(Math.PI * highPassCornerFrequency / sampleRate);
  const highPassWarpedSquare = highPassWarpedFrequency * highPassWarpedFrequency;
  const highPassNormaliser = 1 + (highPassWarpedFrequency / highPassQuality) + highPassWarpedSquare;
  // Not divided by the normaliser: BS.1770 table 2 gives 1, -2, 1, and its -0.691 decibels offset counts on that.
  const highPassFilterFeedforward0 = 1;
  const highPassFilterFeedforward1 = -2;
  const highPassFilterFeedforward2 = 1;
  const highPassFilterFeedback1 = 2 * (highPassWarpedSquare - 1) / highPassNormaliser;
  const highPassFilterFeedback2 = (1 - (highPassWarpedFrequency / highPassQuality) + highPassWarpedSquare) / highPassNormaliser;
  return [
    [shelfFilterFeedforward0, shelfFilterFeedforward1, shelfFilterFeedforward2, shelfFilterFeedback1, shelfFilterFeedback2],
    [highPassFilterFeedforward0, highPassFilterFeedforward1, highPassFilterFeedforward2, highPassFilterFeedback1, highPassFilterFeedback2]
  ];
}

/** One biquad with its history. */
class Biquad {
  private inputOne = 0;
  private inputTwo = 0;
  private outputOne = 0;
  private outputTwo = 0;
  private readonly coefficients: BiquadCoefficients;

  constructor(coefficients: BiquadCoefficients) {
    this.coefficients = coefficients;
  }

  step(input: number): number {
    const [feedforwardZero, feedforwardOne, feedforwardTwo, feedbackOne, feedbackTwo] = this.coefficients;
    const output = feedforwardZero * input + feedforwardOne * this.inputOne + feedforwardTwo * this.inputTwo - feedbackOne * this.outputOne - feedbackTwo * this.outputTwo;
    this.inputTwo = this.inputOne; this.inputOne = input;
    this.outputTwo = this.outputOne; this.outputOne = output;
    return output;
  }
}

/** The K-weighting of one channel: the shelf, then the high pass. */
export class WeightingFilter {
  private readonly shelf: Biquad;
  private readonly highPass: Biquad;

  constructor(sampleRate: number) {
    const [shelf, highPass] = weightingCoefficients(sampleRate);
    this.shelf = new Biquad(shelf);
    this.highPass = new Biquad(highPass);
  }

  step(sample: number): number {
    return this.highPass.step(this.shelf.step(sample));
  }
}
