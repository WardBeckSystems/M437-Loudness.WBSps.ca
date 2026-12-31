/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * AssemblyScript entry of test/check-k-weighting.mjs: feeds a sine through the K-weighting and the loudness integrators
 * of assembly/, the way the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts does.
 */
import { initialiseBs1770Filters } from "../assembly/kweighting/initialiseBs1770Filters";
import { weightingShelfLeft } from "../assembly/kweighting/weightingShelfLeft";
import { weightingShelfRight } from "../assembly/kweighting/weightingShelfRight";
import { weightingHighPassLeft } from "../assembly/kweighting/weightingHighPassLeft";
import { weightingHighPassRight } from "../assembly/kweighting/weightingHighPassRight";
import {
  shelfFeedforward0, shelfFeedforward1, shelfFeedforward2, shelfFeedback1, shelfFeedback2,
  highPassFeedforward0, highPassFeedforward1, highPassFeedforward2, highPassFeedback1, highPassFeedback2,
} from "../assembly/kweighting/state";
import { integrateLoudness } from "../assembly/integrateLoudness";
import { powerToLufs } from "../assembly/powerToLufs";
import { momentaryMeanSquareLeft, momentaryMeanSquareRight, shortTermMeanSquareLeft, shortTermMeanSquareRight } from "../assembly/state";

const BLOCK_SAMPLES: i32 = 128;

/** Gives one coefficient after the design for `sampleRate`: the shelf's b0 b1 b2 a1 a2, then the high pass's. */
export function coefficient(sampleRate: f64, index: i32): f64 {
  initialiseBs1770Filters(sampleRate);
  const all: StaticArray<f64> = [
    shelfFeedforward0, shelfFeedforward1, shelfFeedforward2, shelfFeedback1, shelfFeedback2,
    highPassFeedforward0, highPassFeedforward1, highPassFeedforward2, highPassFeedback1, highPassFeedback2,
  ];
  return all[index];
}

/** Plays a sine of the two amplitudes for `seconds`. */
export function play(sampleRate: f64, amplitudeLeft: f64, amplitudeRight: f64, frequency: f64, seconds: f64): void {
  initialiseBs1770Filters(sampleRate);
  const blocks: i32 = <i32>(sampleRate * seconds) / BLOCK_SAMPLES;
  for (let block: i32 = 0; block < blocks; block++) {
    let sumLeft: f64 = 0.0;
    let sumRight: f64 = 0.0;
    for (let sample: i32 = 0; sample < BLOCK_SAMPLES; sample++) {
      const sine: f64 = Math.sin(2.0 * Math.PI * frequency * <f64>(block * BLOCK_SAMPLES + sample) / sampleRate);
      const weightedLeft: f64 = weightingHighPassLeft(weightingShelfLeft(amplitudeLeft * sine));
      const weightedRight: f64 = weightingHighPassRight(weightingShelfRight(amplitudeRight * sine));
      sumLeft += weightedLeft * weightedLeft;
      sumRight += weightedRight * weightedRight;
    }
    integrateLoudness(sumLeft / <f64>BLOCK_SAMPLES, sumRight / <f64>BLOCK_SAMPLES, <f64>BLOCK_SAMPLES / sampleRate, true);
  }
}

export function momentaryLoudness(): f64 {
  return powerToLufs(momentaryMeanSquareLeft + momentaryMeanSquareRight);
}

export function shortTermLoudness(): f64 {
  return powerToLufs(shortTermMeanSquareLeft + shortTermMeanSquareRight);
}
