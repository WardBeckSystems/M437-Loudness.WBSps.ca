/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The anti-shimmer pyramid: a mip-mapped copy of the history.
 *
 * Level l holds the maximum and the sum (for the mean) of each block of 2^l samples. The blocks start at the
 * absolute sample index, so they do not move when the graph scrolls. The drawing samples the pyramid like a
 * trilinear texture: it interpolates between blocks and between levels.
 *
 * Why: without it, the peaks shimmer when a block edge or a level change goes past a pixel column.
 * It is a separate file because it is one job: history.ts writes into it, draw-curve.ts reads from it.
 * Used by: dbfs-view.ts, history.ts, the drawing files.
 */
import type { DbfsView } from '../dbfs-view';
import { smoothstep } from '../../../src/views/xtm/lib/scale-math';


/** The number of pyramid levels (blocks of max. 16384 samples). Why: a long capture puts many samples into one pixel. */
export const PYR_LEVELS = 14;

/** Gives the history arrays that have a pyramid. Why: pyrReset makes one pyramid for each of them. */
export function pyrSources(v: DbfsView): Float32Array[] {
  return [v.historyLeft, v.historyRight, v.historySum, v.historyDifference,
          v.historyNormalizedLeft, v.historyNormalizedRight, v.historyNormalizedSum, v.historyNormalizedDifference,
          v.historyLufsMomentary, v.historyLufsShortTerm, v.historyLufsIntegrated, v.historyPhase];
}

/** Makes the pyramids again, empty. Why: a new or cleared history needs new pyramids. */
export function pyrReset(v: DbfsView): void {
  v.pyramid = new Map();
  const n = v.bufferSize;
  for (const src of pyrSources(v)) {
    const max: Float32Array[] = [new Float32Array(0)];
    const sum: Float32Array[] = [new Float32Array(0)];
    for (let l = 1; l <= PYR_LEVELS; l++) {
      max.push(new Float32Array((n >> l) + 2).fill(-60));
      sum.push(new Float32Array((n >> l) + 2).fill(0));
    }
    v.pyramid.set(src, { maximum: max, sum });
  }
  v.pyramidFor = v.historyLeft;
  v.absoluteCount = 0;
}

/** Adds the sample at v.head to each block level. Why: pushSample calls it after each sample, so the pyramid stays current. */
export function pyrPush(v: DbfsView): void {
  if (v.count === 0 || v.pyramidFor !== v.historyLeft) pyrReset(v);
  const A = v.absoluteCount;
  const h = v.head;
  for (const [src, lv] of v.pyramid) {
    const val = src[h]!;
    for (let l = 1; l <= PYR_LEVELS; l++) {
      const mx = lv.maximum[l]!, sm = lv.sum[l]!;
      const slot = Math.floor(A / (1 << l)) % mx.length;
      if ((A & ((1 << l) - 1)) === 0) { mx[slot] = val; sm[slot] = val; }
      else { if (val > mx[slot]!) mx[slot] = val; sm[slot] = sm[slot]! + val; }
    }
  }
  v.absoluteCount = A + 1;
}

/** Gives the raw sample at the absolute index a (linear interpolation, kept in the buffer). Why: level 0 of the pyramid. */
export function rawAt(v: DbfsView, hist: Float32Array, a: number): number {
  const oldest = v.absoluteCount - v.count, newest = v.absoluteCount - 1;
  const ac = Math.max(oldest, Math.min(newest, a));
  const a0 = Math.floor(ac), a1 = Math.min(newest, a0 + 1), t = ac - a0;
  const n = v.bufferSize;
  const i0 = ((v.head - (v.absoluteCount - a0)) % n + n) % n;
  const i1 = ((v.head - (v.absoluteCount - a1)) % n + n) % n;
  return hist[i0]! * (1 - t) + hist[i1]! * t;
}

/** Gives the value (max. or mean) of block b at level l, kept in the valid blocks. Why: levelAt interpolates between two blocks. */
export function blockAt(v: DbfsView, hist: Float32Array, l: number, b: number, useMean: boolean): number {
  const lv = v.pyramid.get(hist)!;
  const B = 1 << l;
  const bOld = Math.ceil((v.absoluteCount - v.count) / B), bNew = Math.floor((v.absoluteCount - 1) / B);
  const bc = Math.max(bOld, Math.min(bNew, b));
  const slot = bc % lv.maximum[l]!.length;
  if (!useMean) return lv.maximum[l]![slot]!;
  const filled = Math.min(B, v.absoluteCount - bc * B); // The newest block can be partly full.
  return lv.sum[l]![slot]! / Math.max(1, filled);
}

/** Gives level l at the absolute position a (interpolated between the centres of the blocks). Why: no step at a block edge. */
export function levelAt(v: DbfsView, hist: Float32Array, l: number, a: number, useMean: boolean): number {
  if (l <= 0) return rawAt(v, hist, a);
  const B = 1 << l;
  const bf = a / B - 0.5;
  const b0 = Math.floor(bf), t = bf - b0;
  return blockAt(v, hist, l, b0, useMean) * (1 - t) + blockAt(v, hist, l, b0 + 1, useMean) * t;
}

/**
 * Gives a trilinear sample: level f = log2(samples per pixel) + extra blur, mixed between the two nearest levels.
 *
 * pos = 0 (newest, right) … 1 (oldest, left). After approx. 50 %, the value changes from the peak (max.) to the
 * mean of the block, and the blur increases.
 * Why: the old history is squeezed. Without the blur and the mean, it shows a moiré pattern.
 */
export function pyrSample(v: DbfsView, hist: Float32Array, a: number, samplesPerPx: number, pos: number, meanOnly = false): number {
  const blur = 2.5 * smoothstep(0.5, 1.0, pos);                 // Max. approx. 2.5 octaves of extra smoothing at the left edge.
  const f = Math.max(0, Math.min(PYR_LEVELS - 1, Math.log2(Math.max(1, samplesPerPx)) + blur));
  const l0 = Math.floor(f), t = f - l0;
  const sample = (useMean: boolean) =>
    levelAt(v, hist, l0, a, useMean) * (1 - t) + levelAt(v, hist, l0 + 1, a, useMean) * t;
  const wMean = meanOnly ? 1 : smoothstep(0.35, 0.6, pos);      // The peak at the right of the centre, the mean after 50 %.
  const vMax = wMean < 1 ? sample(false) : 0;
  const vMean = wMean > 0 ? sample(true) : 0;
  return vMax * (1 - wMean) + vMean * wMean;
}
