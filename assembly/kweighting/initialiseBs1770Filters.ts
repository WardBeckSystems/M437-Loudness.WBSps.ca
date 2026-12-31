/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The design of the K-weighting filters for a sample rate.
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/initDsp.ts.
 */
import { WEIGHTING_SHELF_FREQUENCY_HERTZ, WEIGHTING_SHELF_GAIN_DECIBELS, WEIGHTING_SHELF_QUALITY_FACTOR, WEIGHTING_SHELF_BAND_GAIN_EXPONENT, WEIGHTING_HIGH_PASS_FREQUENCY_HERTZ, WEIGHTING_HIGH_PASS_QUALITY_FACTOR } from "./constants";
import {
  shelfFeedforward0, shelfFeedforward1, shelfFeedforward2, shelfFeedback1, shelfFeedback2,
  highPassFeedforward0, highPassFeedforward1, highPassFeedforward2, highPassFeedback1, highPassFeedback2,
} from "./state";

/**
 * Calculates the coefficients of the two K-weighting stages for a sample rate.
 *
 * Why: the default coefficients are for 48 kHz only. The XTM assembly/core/initDsp.ts calls it when the rate is known.
 */
export function initialiseBs1770Filters(sampleRate: f64): void {
  // The coefficients of the high shelf (ITU-R BS.1770-4).
  const shelfFrequency: f64 = WEIGHTING_SHELF_FREQUENCY_HERTZ;
  const gainDecibels: f64 = WEIGHTING_SHELF_GAIN_DECIBELS;
  const shelfQualityFactor: f64 = WEIGHTING_SHELF_QUALITY_FACTOR;
  const prewarped: f64 = Math.tan(Math.PI * shelfFrequency / sampleRate);
  const highGain: f64 = Math.pow(10.0, gainDecibels / 20.0);
  const bandGain: f64 = Math.pow(highGain, WEIGHTING_SHELF_BAND_GAIN_EXPONENT);

  const shelfNormaliser: f64 = 1.0 + prewarped / shelfQualityFactor + prewarped * prewarped;
  shelfFeedforward0 = (highGain + bandGain * prewarped / shelfQualityFactor + prewarped * prewarped) / shelfNormaliser;
  shelfFeedforward1 = 2.0 * (prewarped * prewarped - highGain) / shelfNormaliser;
  shelfFeedforward2 = (highGain - bandGain * prewarped / shelfQualityFactor + prewarped * prewarped) / shelfNormaliser;
  shelfFeedback1 = 2.0 * (prewarped * prewarped - 1.0) / shelfNormaliser;
  shelfFeedback2 = (1.0 - prewarped / shelfQualityFactor + prewarped * prewarped) / shelfNormaliser;

  // The coefficients of the RLB (Revised Low-frequency B-weighting) high pass.
  const highPassFrequency: f64 = WEIGHTING_HIGH_PASS_FREQUENCY_HERTZ;
  const highPassQualityFactor: f64 = WEIGHTING_HIGH_PASS_QUALITY_FACTOR;
  const highPassPrewarped: f64 = Math.tan(Math.PI * highPassFrequency / sampleRate);
  const highPassNormaliser: f64 = 1.0 + highPassPrewarped / highPassQualityFactor + highPassPrewarped * highPassPrewarped;

  // Not divided by the normaliser: BS.1770 table 2 gives 1, -2, 1, and its -0.691 decibels offset counts on that.
  highPassFeedforward0 = 1.0;
  highPassFeedforward1 = -2.0;
  highPassFeedforward2 = 1.0;
  highPassFeedback1 = 2.0 * (highPassPrewarped * highPassPrewarped - 1.0) / highPassNormaliser;
  highPassFeedback2 = (1.0 - highPassPrewarped / highPassQualityFactor + highPassPrewarped * highPassPrewarped) / highPassNormaliser;
}
