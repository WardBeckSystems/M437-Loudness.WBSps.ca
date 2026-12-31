/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The loudness meter of ITU-R BS.1770 with the time windows of EBU (European Broadcasting Union) R128, Tech 3341 (momentary,
 * short-term, gated integrated) and Tech 3342 (LRA (Loudness Range)).
 *
 * Why: the XTM (Ward-Beck XTM console) meters all its loudness here, on both meter paths (WebAssembly and JavaScript), from
 * the raw samples. It takes the K-weighted mean square of each channel each 10 milliseconds; every window is a
 * rectangular window over those steps:
 *   momentary    the last 400 milliseconds
 *   short-term   the last 3 seconds
 *   integrated   400 milliseconds gating blocks, one each 100 milliseconds (75 % overlap), absolute gate −70 LUFS
 *                (Loudness Units relative to Full Scale), then relative gate 10 LU under the mean of those
 *   LRA          the short-term values each 100 milliseconds (loudness range: see LoudnessRange)
 * Used by: the XTM src/audio/audio-engine.ts, src/audio/engine/js-levels.ts, wasm-levels.ts, graph.ts.
 * No value imports except k-weighting.ts, so Node runs it in test/check-bs1770.mjs.
 */
import { WeightingFilter } from './k-weighting.ts';

/** The absolute gate of BS.1770 and of Tech 3342, LUFS: what is not above it is not programme. */
export const ABSOLUTE_GATE_LUFS = -70;
/** The relative gate of the integrated loudness, LU below the mean of the blocks above the absolute gate (BS.1770-4). */
export const RELATIVE_GATE_LU = 10;
/** Steps (10 milliseconds each) in the momentary window and in one gating block: 400 milliseconds. */
const MOMENTARY_STEPS = 40;
/** Steps in the short-term window: 3 seconds. */
const SHORT_TERM_STEPS = 300;
/** Steps between two gating blocks, and between two LRA values: 100 milliseconds. */
const HOP_STEPS = 10;
/** The histogram of the gating blocks: 0.01 LU bins from the absolute gate to +10 LUFS. Why: a programme of any length takes the same memory. */
const HISTOGRAM_BINS_PER_LU = 100;
const HISTOGRAM_BINS = 80 * HISTOGRAM_BINS_PER_LU;

/** Gives the LUFS of a K-weighted mean square (BS.1770 equation 2), −Infinity for silence. */
export function loudnessOf(meanSquare: number): number {
  return meanSquare > 0 ? -0.691 + 10 * Math.log10(meanSquare) : -Infinity;
}

/** Gives the K-weighted mean square of a LUFS value. Why: the gates are means of energies, not of LUFS. */
export function meanSquareOf(loudness: number): number {
  return Math.pow(10, (loudness + 0.691) / 10);
}

/** Changes a mean square to LUFS, with a floor of −60 LUFS. Why: the scope and the meters show LUFS down to −60. */
export function toLufs(meanSquare: number): number {
  return Math.max(-60, loudnessOf(meanSquare));
}

/** The gated integrated loudness (BS.1770-4) of the 400 milliseconds gating blocks. */
export class GatedLoudness {
  private counts = new Float64Array(HISTOGRAM_BINS);
  private sums = new Float64Array(HISTOGRAM_BINS);

  /** Takes the weighted mean square of one gating block. The absolute gate drops it at −70 LUFS and below. */
  add(meanSquare: number): void {
    const loudness = loudnessOf(meanSquare);
    if (!(loudness > ABSOLUTE_GATE_LUFS)) return;
    const bin = Math.min(HISTOGRAM_BINS - 1, Math.floor((loudness - ABSOLUTE_GATE_LUFS) * HISTOGRAM_BINS_PER_LU));
    this.counts[bin]++;
    this.sums[bin] += meanSquare;
  }

  /** Gives the LUFS of the mean of the blocks from bin `first` up, −Infinity when there is none. */
  private meanFrom(first: number): number {
    let count = 0, sum = 0;
    for (let bin = first; bin < HISTOGRAM_BINS; bin++) { count += this.counts[bin]; sum += this.sums[bin]; }
    return count > 0 ? loudnessOf(sum / count) : -Infinity;
  }

  /** Gives the integrated loudness, LUFS; −Infinity before the first block above the absolute gate. */
  loudness(): number {
    const relativeGate = this.meanFrom(0) - RELATIVE_GATE_LU;
    const first = Math.ceil((relativeGate - ABSOLUTE_GATE_LUFS) * HISTOGRAM_BINS_PER_LU);
    return this.meanFrom(Math.max(0, Number.isFinite(first) ? first : 0));
  }
}

/** The most values in the LRA history: 5 minutes at 10 values each second. Why: no analyzer keeps more than 5 minutes (DESIGN.md §6). */
export const LRA_HISTORY_MOST = 3000;
/** The LRA relative gate (LU below the mean of the history). Why: EBU Tech 3342 removes the quiet parts with it. */
export const LRA_RELATIVE_GATE_LU = 20;

/** Gives the first position in the sorted list whose value is not below `value`. Why: insert, remove and gate with no full sort. */
function lowerBound(values: number[], value: number): number {
  let lower = 0, upper = values.length;
  while (lower < upper) {
    const middle = (lower + upper) >>> 1;
    if (values[middle] < value) lower = middle + 1; else upper = middle;
  }
  return lower;
}

/**
 * The loudness range (EBU Tech 3342) of the short-term values of the last 5 minutes: the 95th less the 10th percentile of
 * the values above the absolute gate (−70 LUFS) and the relative gate (20 LU below their mean energy).
 */
export class LoudnessRange {
  /** Oldest first. */
  history: number[] = [];
  /** The same values, low to high. Why: the percentiles need no full sort (XTM (Ward-Beck XTM console) issue 80). */
  sorted: number[] = [];
  private sumOfMeanSquares = 0;
  /** The loudness range now, LU; 0 under 10 gated values. */
  value = 0;

  /** Takes one short-term value (LUFS), one each 100 milliseconds. */
  add(shortTerm: number): void {
    if (!(shortTerm > ABSOLUTE_GATE_LUFS)) return;
    this.history.push(shortTerm);
    this.sorted.splice(lowerBound(this.sorted, shortTerm), 0, shortTerm);
    this.sumOfMeanSquares += meanSquareOf(shortTerm);
    if (this.history.length > LRA_HISTORY_MOST) {
      const oldest = this.history.shift() as number;
      this.sorted.splice(lowerBound(this.sorted, oldest), 1);
      this.sumOfMeanSquares = Math.max(0, this.sumOfMeanSquares - meanSquareOf(oldest));
    }
    this.value = this.measure();
  }

  private measure(): number {
    if (this.sorted.length < 10) return 0;
    const from = lowerBound(this.sorted, loudnessOf(this.sumOfMeanSquares / this.sorted.length) - LRA_RELATIVE_GATE_LU);
    const count = this.sorted.length - from;
    if (count < 10) return 0;
    // The percentile positions of the Tech 3342 reference program.
    const at = (share: number) => this.sorted[from + Math.round((count - 1) * share)];
    return at(0.95) - at(0.10);
  }
}

/** The loudness of one programme of up to any number of channels, fed with raw samples. */
export class LoudnessMeter {
  private readonly filters: WeightingFilter[];
  /** The samples in one step of 10 milliseconds. */
  private readonly stepSamples: number;
  private readonly sumsOfSquares: number[];
  private samplesInStep = 0;
  /** The mean squares of the last 3 seconds of steps, one ring for each channel. */
  private readonly rings: Float64Array[];
  private stepCount = 0;
  private gated = new GatedLoudness();
  private range = new LoudnessRange();

  readonly sampleRate: number;
  /** The BS.1770 table 3 weight of each channel: 1.0 for left, right and centre. */
  private readonly weights: number[];

  constructor(sampleRate: number, weights: number[] = [1, 1]) {
    this.sampleRate = sampleRate;
    this.weights = weights;
    this.stepSamples = Math.max(1, Math.round(sampleRate / 100));
    this.filters = weights.map(() => new WeightingFilter(sampleRate));
    this.sumsOfSquares = weights.map(() => 0);
    this.rings = weights.map(() => new Float64Array(SHORT_TERM_STEPS));
  }

  /** Meters one block of samples, one array for each channel, all of one length. */
  add(channels: ArrayLike<number>[]): void {
    const sampleCount = channels[0].length;
    for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
      for (let channel = 0; channel < this.filters.length; channel++) {
        const weighted = this.filters[channel].step(channels[channel][sampleIndex]);
        this.sumsOfSquares[channel] += weighted * weighted;
      }
      if (++this.samplesInStep === this.stepSamples) this.closeStep();
    }
  }

  /** Puts the step into the rings, and each 100 milliseconds gives a gating block and an LRA value. */
  private closeStep(): void {
    this.rings.forEach((ring, channel) => {
      ring[this.stepCount % SHORT_TERM_STEPS] = this.sumsOfSquares[channel] / this.stepSamples;
      this.sumsOfSquares[channel] = 0;
    });
    this.samplesInStep = 0;
    this.stepCount++;
    if (this.stepCount % HOP_STEPS !== 0) return;
    if (this.stepCount >= MOMENTARY_STEPS) this.gated.add(this.windowMeanSquare(MOMENTARY_STEPS));
    if (this.stepCount >= SHORT_TERM_STEPS) this.range.add(loudnessOf(this.windowMeanSquare(SHORT_TERM_STEPS)));
  }

  /** The mean square of one channel over the last `steps` steps. Steps before the start are silence. */
  private channelMeanSquare(channel: number, steps: number): number {
    const ring = this.rings[channel];
    let sum = 0;
    for (let back = 1; back <= Math.min(steps, this.stepCount); back++) sum += ring[(this.stepCount - back) % SHORT_TERM_STEPS];
    return sum / steps;
  }

  private windowMeanSquare(steps: number): number {
    return this.weights.reduce((sum, weight, channel) => sum + weight * this.channelMeanSquare(channel, steps), 0);
  }

  /** Momentary loudness, LUFS. */
  momentary(): number { return loudnessOf(this.windowMeanSquare(MOMENTARY_STEPS)); }
  /** Momentary loudness of one channel alone, unweighted, LUFS. */
  channelMomentary(channel: number): number { return loudnessOf(this.channelMeanSquare(channel, MOMENTARY_STEPS)); }
  /** Short-term loudness, LUFS. */
  shortTerm(): number { return loudnessOf(this.windowMeanSquare(SHORT_TERM_STEPS)); }
  /** Integrated loudness, LUFS; −Infinity before the first gated block. */
  integrated(): number { return this.gated.loudness(); }
  /** Loudness range, LU. */
  loudnessRange(): number { return this.range.value; }

  /** Starts every measurement again. The K-filter state stays. */
  reset(): void {
    this.rings.forEach((ring) => ring.fill(0));
    this.sumsOfSquares.fill(0);
    this.samplesInStep = 0;
    this.stepCount = 0;
    this.gated = new GatedLoudness();
    this.range = new LoudnessRange();
  }
}

/** The loudness values the meters show, LUFS (LRA in LU). */
export interface LoudnessReading {
  momentary: number;
  shortTerm: number;
  integrated: number;
  lra: number;
  momentaryLeft: number;
  momentaryRight: number;
}

/** What holds the console's meter. */
export interface LoudnessHolder { loudnessMeter: LoudnessMeter | null }

/**
 * Meters one stereo block and gives the values to show. A new sample rate makes a new meter.
 *
 * Why: both meter paths call it, so they read alike.
 */
export function meterLoudness(holder: LoudnessHolder, left: Float32Array, right: Float32Array, sampleRate: number): LoudnessReading {
  if (holder.loudnessMeter?.sampleRate !== sampleRate) holder.loudnessMeter = new LoudnessMeter(sampleRate);
  const meter = holder.loudnessMeter;
  meter.add([left, right]);
  const shown = (loudness: number) => Math.max(-60, loudness);
  return {
    momentary: shown(meter.momentary()),
    shortTerm: shown(meter.shortTerm()),
    integrated: meter.integrated(),
    lra: meter.loudnessRange(),
    momentaryLeft: shown(meter.channelMomentary(0)),
    momentaryRight: shown(meter.channelMomentary(1))
  };
}

/** Starts the integrated loudness and the LRA again. Why: a new source is a new programme (graph.ts), and the scope's CLEAR starts again. */
export function resetLoudness(holder: LoudnessHolder): void {
  holder.loudnessMeter?.reset();
}
