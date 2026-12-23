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


/** The number of pyramid levels (blocks of maximum 16384 samples). Why: a long capture puts many samples into one pixel. */
export const PYRAMID_LEVELS = 14;

/** Gives the history arrays that have a pyramid. Why: pyramidReset makes one pyramid for each of them. */
export function pyramidSources(view: DbfsView): Float32Array[] {
  return [view.historyLeft, view.historyRight, view.historySum, view.historyDifference,
          view.historyNormalizedLeft, view.historyNormalizedRight, view.historyNormalizedSum, view.historyNormalizedDifference,
          view.historyLufsMomentary, view.historyLufsShortTerm, view.historyLufsIntegrated, view.historyPhase];
}

/** Makes the pyramids again, empty. Why: a new or cleared history needs new pyramids. */
export function pyramidReset(view: DbfsView): void {
  view.pyramid = new Map();
  const count = view.bufferSize;
  for (const source of pyramidSources(view)) {
    const maximum: Float32Array[] = [new Float32Array(0)];
    const sum: Float32Array[] = [new Float32Array(0)];
    for (let level = 1; level <= PYRAMID_LEVELS; level++) {
      maximum.push(new Float32Array((count >> level) + 2).fill(-60));
      sum.push(new Float32Array((count >> level) + 2).fill(0));
    }
    view.pyramid.set(source, { maximum: maximum, sum });
  }
  view.pyramidFor = view.historyLeft;
  view.absoluteCount = 0;
}

/** Adds the sample at v.head to each block level. Why: pushSample calls it after each sample, so the pyramid stays current. */
export function pyramidPush(view: DbfsView): void {
  if (view.count === 0 || view.pyramidFor !== view.historyLeft) pyramidReset(view);
  const absoluteCount = view.absoluteCount;
  const head = view.head;
  for (const [source, levels] of view.pyramid) {
    const value = source[head]!;
    for (let level = 1; level <= PYRAMID_LEVELS; level++) {
      const maximum = levels.maximum[level]!, sum = levels.sum[level]!;
      const slot = Math.floor(absoluteCount / (1 << level)) % maximum.length;
      if ((absoluteCount & ((1 << level) - 1)) === 0) { maximum[slot] = value; sum[slot] = value; }
      else { if (value > maximum[slot]!) maximum[slot] = value; sum[slot] = sum[slot]! + value; }
    }
  }
  view.absoluteCount = absoluteCount + 1;
}

/** Gives the raw sample at the absolute index a (linear interpolation, kept in the buffer). Why: level 0 of the pyramid. */
export function rawAt(view: DbfsView, history: Float32Array, position: number): number {
  const oldest = view.absoluteCount - view.count, newest = view.absoluteCount - 1;
  const ac = Math.max(oldest, Math.min(newest, position));
  const a0 = Math.floor(ac), a1 = Math.min(newest, a0 + 1), remainder = ac - a0;
  const count = view.bufferSize;
  const firstSlot = ((view.head - (view.absoluteCount - a0)) % count + count) % count;
  const secondSlot = ((view.head - (view.absoluteCount - a1)) % count + count) % count;
  return history[firstSlot]! * (1 - remainder) + history[secondSlot]! * remainder;
}

/** Gives the value (maximum or mean) of block b at level l, kept in the valid blocks. Why: levelAt interpolates between two blocks. */
export function blockAt(view: DbfsView, history: Float32Array, level: number, block: number, useMean: boolean): number {
  const levels = view.pyramid.get(history)!;
  const blockLength = 1 << level;
  const oldestBlock = Math.ceil((view.absoluteCount - view.count) / blockLength), newestBlock = Math.floor((view.absoluteCount - 1) / blockLength);
  const bc = Math.max(oldestBlock, Math.min(newestBlock, block));
  const slot = bc % levels.maximum[level]!.length;
  if (!useMean) return levels.maximum[level]![slot]!;
  const filled = Math.min(blockLength, view.absoluteCount - bc * blockLength); // The newest block can be partly full.
  return levels.sum[level]![slot]! / Math.max(1, filled);
}

/** Gives level l at the absolute position a (interpolated between the centres of the blocks). Why: no step at a block edge. */
export function levelAt(view: DbfsView, history: Float32Array, level: number, position: number, useMean: boolean): number {
  if (level <= 0) return rawAt(view, history, position);
  const blockLength = 1 << level;
  const blockPosition = position / blockLength - 0.5;
  const lowerBlock = Math.floor(blockPosition), remainder = blockPosition - lowerBlock;
  return blockAt(view, history, level, lowerBlock, useMean) * (1 - remainder) + blockAt(view, history, level, lowerBlock + 1, useMean) * remainder;
}

/**
 * Gives a trilinear sample: level f = log2(samples per pixel) + extra blur, mixed between the two nearest levels.
 *
 * position = 0 (newest, right) … 1 (oldest, left). After approximately 50 %, the value changes from the peak (maximum.) to the
 * mean of the block, and the blur increases.
 * Why: the old history is squeezed. Without the blur and the mean, it shows a moiré pattern.
 */
export function pyramidSample(view: DbfsView, history: Float32Array, position: number, samplesPerPixel: number, samplePosition: number, meanOnly = false): number {
  const blur = 2.5 * smoothstep(0.5, 1.0, samplePosition);                 // Maximum. approximately 2.5 octaves of extra smoothing at the left edge.
  const levelPosition = Math.max(0, Math.min(PYRAMID_LEVELS - 1, Math.log2(Math.max(1, samplesPerPixel)) + blur));
  const lowerLevel = Math.floor(levelPosition), remainder = levelPosition - lowerLevel;
  const sample = (useMean: boolean) =>
    levelAt(view, history, lowerLevel, position, useMean) * (1 - remainder) + levelAt(view, history, lowerLevel + 1, position, useMean) * remainder;
  const meanWeight = meanOnly ? 1 : smoothstep(0.35, 0.6, samplePosition);      // The peak at the right of the centre, the mean after 50 %.
  const maximumValue = meanWeight < 1 ? sample(false) : 0;
  const meanValue = meanWeight > 0 ? sample(true) : 0;
  return maximumValue * (1 - meanWeight) + meanValue * meanWeight;
}
