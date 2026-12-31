/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ITU-R BS.1770 / EBU (European Broadcasting Union) R128 loudness in JavaScript: momentary (400 milliseconds), short-term (3 s), the gated
 * integrated loudness and the loudness range (LRA (Loudness Range)).
 *
 * Why: the XTM (Ward-Beck XTM console) uses it when the WebAssembly DSP (Digital Signal Processing) is not loaded, and for the integrated loudness and the LRA at all
 * times. It is a separate file from k-weighting.ts because it integrates; it does not filter.
 * Used by: the XTM src/audio/audio-engine.ts, src/audio/engine/coefficients.ts, graph.ts, js-levels.ts, wasm-levels.ts.
 */

import type { XtmAudioEngine } from '../../../src/audio/audio-engine';
import type { LufsState } from '../../../src/audio/engine/types';

/** The absolute gate: the mean square of −70 LUFS (Loudness Units relative to Full Scale). Why: BS.1770 counts only the blocks above −70 LUFS in the integrated loudness. */
export const LUFS_ABSOLUTE_GATE_ENERGY = 1.25e-7;

/** Calculates the integrator factors of M (400 milliseconds) and S (3000 milliseconds) for blocks of 1024 samples. Why: the engine sets them when the sample rate is known. */
export function computeLufsTimeConstants(engine: XtmAudioEngine, sampleRate: number): void {
  const blockTimeSeconds = 1024 / sampleRate;
  engine.lufsAlphaMomentary = 1.0 - Math.exp(-blockTimeSeconds / 0.400);
  engine.lufsAlphaShortTerm = 1.0 - Math.exp(-blockTimeSeconds / 3.000);
}

/** Changes a mean-square energy to LUFS, with a floor of −60 LUFS. Why: the scope and the meters show LUFS down to −60. */
export function toLufs(energy: number): number {
  return energy > 1e-12 ? Math.max(-60, -0.691 + 10 * Math.log10(energy)) : -60;
}

/** Adds the energy of one block to the integrated accumulator. Why: the integrated loudness is the mean of all gated blocks. */
export function accumulateIntegrated(st: LufsState, blockTotalEnergy: number): void {
  st.sumEnergy += blockTotalEnergy;
  st.blockCount++;
}

/** Gives the gated integrated loudness, or −Infinity before the first gated block. Why: the HUD and the LUFS I trace show it. */
export function integratedLufs(st: LufsState): number {
  const integratedEnergy = st.blockCount > 0 ? (st.sumEnergy / st.blockCount) : 0;
  return integratedEnergy > 0 ? toLufs(integratedEnergy) : -Infinity;
}

/** The time between two short-term values in the LRA history (s). Why: EBU Tech 3342 asks for minimum 10 values each second. */
export const LRA_STEP_SECONDS = 0.1;
/** The most values in the LRA history: 5 minimum at 10 values each second. Why: no analyzer keeps more than 5 minimum (DESIGN.md §6). */
export const LRA_HISTORY_MOST = 3000;
/** The LRA relative gate (LU below the mean of the history). Why: EBU Tech 3342 removes the quiet parts with it. */
export const LRA_RELATIVE_GATE_LU = 20;

/** Gives the mean-square energy of a LUFS value. Why: the relative gate is a mean of energies, not of LUFS. */
function energyOf(lufs: number): number {
  return Math.pow(10, (lufs + 0.691) / 10);
}

/** Gives the first index in the sorted array `a` whose value is not below `v`. Why: insert, remove and gate with no full sort. */
function lowerBound(values: number[], value: number): number {
  let lower = 0, upper = values.length;
  while (lower < upper) {
    const mid = (lower + upper) >>> 1;
    if (values[mid] < value) lower = mid + 1; else upper = mid;
  }
  return lower;
}

/**
 * Adds the short-term loudness of one block of `blockSeconds` seconds. Each 100 milliseconds of audio, the value goes into the LRA
 * history and st.lra is calculated again. Gives true when a value went in.
 *
 * Why: the meters call it for each block (2.7 milliseconds to 21 milliseconds). One value for each block made the history only 0.5 s
 * long, and the LRA sorted 200 values for each block (XTM#80). Values at the −60 LUFS floor (silence) do not go in.
 */
export function pushShortTerm(st: LufsState, shortTermLoudness: number, blockSeconds = LRA_STEP_SECONDS): boolean {
  st.shortTermAge += blockSeconds;
  if (st.shortTermAge < LRA_STEP_SECONDS) return false;
  st.shortTermAge = Math.min(st.shortTermAge - LRA_STEP_SECONDS, LRA_STEP_SECONDS);
  if (!(shortTermLoudness > -60)) return false;
  st.shortTermHistory.push(shortTermLoudness);
  st.shortTermSorted.splice(lowerBound(st.shortTermSorted, shortTermLoudness), 0, shortTermLoudness);
  st.shortTermSumOfEnergies += energyOf(shortTermLoudness);
  if (st.shortTermHistory.length > LRA_HISTORY_MOST) {
    const old = st.shortTermHistory.shift() as number;
    st.shortTermSorted.splice(lowerBound(st.shortTermSorted, old), 1);
    st.shortTermSumOfEnergies = Math.max(0, st.shortTermSumOfEnergies - energyOf(old));
  }
  st.lra = loudnessRange(st);
  return true;
}

/**
 * Gives the loudness range (LU, EBU Tech 3342): p95 − p10 of the short-term values above the relative gate
 * (−20 LU below their mean energy). Gives 0 when fewer than 10 values pass the gate.
 *
 * Why: the HUD shows the LRA. pushShortTerm keeps st.lra with it, so the meters do not call it for each block.
 */
export function loudnessRange(st: LufsState): number {
  const sorted = st.shortTermSorted;
  if (sorted.length < 10 || st.shortTermSumOfEnergies <= 0) return 0;
  const gate = -0.691 + 10 * Math.log10(st.shortTermSumOfEnergies / sorted.length) - LRA_RELATIVE_GATE_LU;
  const from = lowerBound(sorted, gate);
  const count = sorted.length - from;
  if (count < 10) return 0;
  const percentile10 = sorted[from + Math.floor(count * 0.10)];
  const percentile95 = sorted[from + Math.min(count - 1, Math.floor(count * 0.95))];
  return Math.max(0, percentile95 - percentile10);
}

/**
 * Moves the M and S mean-square integrators (the JavaScript path) forward by one block of `frames` samples.
 *
 * Why: without the WebAssembly DSP, js-levels calls it once for each block. It also adds gated blocks to the
 * integrated loudness.
 */
export function integrateMomentaryShort(engine: XtmAudioEngine, leftBlockEnergy: number, rightBlockEnergy: number, hasSignal: boolean, frames = 1024): void {
  const st = engine.lufsState;
  // The time constants come from the real block length (1024 frames from the worklet and an MXL (Media eXchange Layer) feed; other lengths work).
  const elapsedSeconds = frames / (engine.audioContext?.sampleRate || 48000);
  const momentaryAlpha = 1.0 - Math.exp(-elapsedSeconds / 0.400), shortTermAlpha = 1.0 - Math.exp(-elapsedSeconds / 3.000);
  engine.lufsAlphaMomentary = momentaryAlpha;
  engine.lufsAlphaShortTerm = shortTermAlpha;
  if (hasSignal) {
    st.meanSquareMomentaryLeft += momentaryAlpha * (leftBlockEnergy - st.meanSquareMomentaryLeft);
    st.meanSquareMomentaryRight += momentaryAlpha * (rightBlockEnergy - st.meanSquareMomentaryRight);

    st.meanSquareShortTermLeft += shortTermAlpha * (leftBlockEnergy - st.meanSquareShortTermLeft);
    st.meanSquareShortTermRight += shortTermAlpha * (rightBlockEnergy - st.meanSquareShortTermRight);

    const blockTotalEnergy = leftBlockEnergy + rightBlockEnergy;
    if (blockTotalEnergy > LUFS_ABSOLUTE_GATE_ENERGY) { // The −70 LUFS gate.
      accumulateIntegrated(st, blockTotalEnergy);
    }
  } else {
    // The fall in each second is the same for each block length (0.92 / 0.97 for each 1024 samples).
    const blocks = frames / 1024, momentaryDecay = Math.pow(0.92, blocks), shortTermDecay = Math.pow(0.97, blocks);
    st.meanSquareMomentaryLeft *= momentaryDecay;
    st.meanSquareMomentaryRight *= momentaryDecay;
    st.meanSquareShortTermLeft *= shortTermDecay;
    st.meanSquareShortTermRight *= shortTermDecay;
  }
}

/** Clears the JavaScript M, S, I and LRA accumulators. The K-filter state stays. Why: resetLoudness and a CLEAR start the integration again. */
export function clearLufsAccumulators(st: LufsState): void {
  st.meanSquareMomentaryLeft = 0;
  st.meanSquareMomentaryRight = 0;
  st.meanSquareShortTermLeft = 0;
  st.meanSquareShortTermRight = 0;
  st.sumEnergy = 0;
  st.blockCount = 0;
  st.shortTermHistory = [];
  st.shortTermSorted = [];
  st.shortTermSumOfEnergies = 0;
  st.shortTermAge = 0;
  st.lra = 0;
}

/**
 * Resets the BS.1770 integrated loudness and the LRA accumulators, in JavaScript and in the WebAssembly DSP.
 *
 * Why: a new source is a new programme (src/audio/engine/graph.ts), and the scope's CLEAR starts again.
 */
export function resetLoudness(engine: XtmAudioEngine): void {
  clearLufsAccumulators(engine.lufsState);
  if (engine.wasmDsp && engine.wasmDsp.ready) {
    engine.wasmDsp.resetLoudness();
  }
}
