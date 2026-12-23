/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ring buffers of the scope's history: the allocation, the clear and the push of samples at the capture speed.
 *
 * Why: the history is the data of the scope. It is a separate file from the drawing (render.ts, draw-curve.ts).
 * Used by: dbfs-view.ts.
 */
import type { DbfsView } from '../dbfs-view';
import { pyramidPush } from './pyramid';

/** Makes each history ring buffer again with n entries (levels at −60, phase at +1). Why: the constructor and resizeBuffer need empty buffers. */
export function allocateHistories(view: DbfsView, size: number): void {
  view.historyLeft = new Float32Array(size).fill(-60);
  view.historyRight = new Float32Array(size).fill(-60);
  view.historySum = new Float32Array(size).fill(-60);
  view.historyDifference = new Float32Array(size).fill(-60);
  view.historyNormalizedLeft = new Float32Array(size).fill(-60);
  view.historyNormalizedRight = new Float32Array(size).fill(-60);
  view.historyNormalizedSum = new Float32Array(size).fill(-60);
  view.historyNormalizedDifference = new Float32Array(size).fill(-60);
  view.historyLufsMomentary = new Float32Array(size).fill(-60);
  view.historyLufsShortTerm = new Float32Array(size).fill(-60);
  view.historyLufsIntegrated = new Float32Array(size).fill(-60);
  view.historyPhase = new Float32Array(size).fill(1.0);
}

/** Changes the size of the ring buffers and empties them. Why: a new capture speed or length needs a new size. */
export function resizeBuffer(view: DbfsView, newSize: number): void {
  if (view.bufferSize === newSize) return;
  view.bufferSize = newSize;
  allocateHistories(view, newSize);
  view.head = 0;
  view.count = 0;
  view.lastPushTime = 0;
  view.pushAccumulator = 0;
  view.graphDirty = true;
}

/** Empties the history, the envelopes, the maxima and the clip counts. Why: the scope's CLEAR starts the scope again. */
export function clearHistory(view: DbfsView): void {
  view.head = 0;
  view.count = 0;
  view.lastPushTime = 0;
  view.pushAccumulator = 0;
  view.historyLeft.fill(-60);
  view.historyRight.fill(-60);
  view.historySum.fill(-60);
  view.historyDifference.fill(-60);
  view.historyNormalizedLeft.fill(-60);
  view.historyNormalizedRight.fill(-60);
  view.historyNormalizedSum.fill(-60);
  view.historyNormalizedDifference.fill(-60);
  view.historyLufsMomentary.fill(-60);
  view.historyLufsShortTerm.fill(-60);
  view.historyLufsIntegrated.fill(-60);
  view.envelopeLeft = -60;
  view.envelopeRight = -60;
  view.envelopeSum = -60;
  view.envelopeDifference = -60;
  view.envelopeLufsMomentary = -60;
  view.envelopeLufsShortTerm = -60;
  view.normalizedLeft = -60;
  view.normalizedRight = -60;
  view.normalizedSum = -60;
  view.normalizedDifference = -60;
  view.peakMaximumLeft = -60;
  view.peakMaximumRight = -60;
  view.lufsMaximumMomentary = -60;
  view.clipCountLeft = 0;
  view.clipCountRight = 0;
  view.graphDirty = true;
}

/**
 * Adds the current levels to the history at the capture speed, with a peak envelope on each trace.
 *
 * Why: the meters give one value for each frame. The scope records samples at its own speed (captureSpeed),
 * so this function adds 0 … 24 samples for each call.
 */
export function pushSample(view: DbfsView, leftDecibels: number, rightDecibels: number, momentaryLoudness: number, shortTermLoudness: number, phase: number, sumDecibels: number, differenceDecibels: number, integratedLoudness: number): void {
  const now = performance.now();
  if (!view.lastPushTime) {
    view.lastPushTime = now;
    view.pushAccumulator = 0;
  }
  const elapsedSeconds = Math.max(0.0005, Math.min(0.25, (now - view.lastPushTime) / 1000));
  view.lastPushTime = now;
  view.pushAccumulator = (view.pushAccumulator || 0) + elapsedSeconds;

  const sampleSeconds = 1 / view.captureSpeed;
  const steps = Math.floor(view.pushAccumulator / sampleSeconds);
  if (steps <= 0) return;
  view.pushAccumulator -= steps * sampleSeconds;
  if (view.pushAccumulator > sampleSeconds * 24) view.pushAccumulator = 0;
  const runSteps = Math.min(steps, 24);

  const leftLevel = isFinite(leftDecibels) ? Math.max(-60, Math.min(0, leftDecibels)) : -60;
  const rightLevel = isFinite(rightDecibels) ? Math.max(-60, Math.min(0, rightDecibels)) : -60;
  const sumLevel = isFinite(sumDecibels) ? Math.max(-60, Math.min(6.02, sumDecibels)) : -60;
  const differenceLevel = isFinite(differenceDecibels) ? Math.max(-60, Math.min(6.02, differenceDecibels)) : -60;
  const momentaryLevel = isFinite(momentaryLoudness) ? Math.max(-60, Math.min(0, momentaryLoudness)) : -60;
  const shortTermLevel = isFinite(shortTermLoudness) ? Math.max(-60, Math.min(0, shortTermLoudness)) : -60;
  const integratedLevel = isFinite(integratedLoudness) ? Math.max(-60, Math.min(0, integratedLoudness)) : -60;
  const phaseLevel = isFinite(phase) ? Math.max(-1, Math.min(1, phase)) : 1.0;

  // The peak envelope: an instant attack and a release of approximately 75 dB/s.
  const decay = 75 * sampleSeconds;
  const normaliseAlpha = 1.0 - Math.exp(-sampleSeconds / 0.400);
  const momentaryDecay = 30 * sampleSeconds;
  const shortTermDecay = 10 * sampleSeconds;

  for (let step = 0; step < runSteps; step++) {
    view.envelopeLeft = (leftLevel >= view.envelopeLeft) ? leftLevel : Math.max(-60, view.envelopeLeft - decay);
    view.envelopeRight = (rightLevel >= view.envelopeRight) ? rightLevel : Math.max(-60, view.envelopeRight - decay);
    view.envelopeSum = (sumLevel >= view.envelopeSum) ? sumLevel : Math.max(-60, view.envelopeSum - decay);
    view.envelopeDifference = (differenceLevel >= view.envelopeDifference) ? differenceLevel : Math.max(-60, view.envelopeDifference - decay);

    // The time-normalized traces. They use the 400 milliseconds window of the BS.1770 momentary loudness.
    view.normalizedLeft += normaliseAlpha * (view.envelopeLeft - view.normalizedLeft);
    view.normalizedRight += normaliseAlpha * (view.envelopeRight - view.normalizedRight);
    view.normalizedSum += normaliseAlpha * (view.envelopeSum - view.normalizedSum);
    view.normalizedDifference += normaliseAlpha * (view.envelopeDifference - view.normalizedDifference);

    // The envelope of the loudness traces.
    view.envelopeLufsMomentary = (view.envelopeLufsMomentary === undefined || view.count === 0) ? momentaryLevel : ((momentaryLevel >= view.envelopeLufsMomentary) ? momentaryLevel : Math.max(-60, view.envelopeLufsMomentary - momentaryDecay));
    view.envelopeLufsShortTerm = (view.envelopeLufsShortTerm === undefined || view.count === 0) ? shortTermLevel : ((shortTermLevel >= view.envelopeLufsShortTerm) ? shortTermLevel : Math.max(-60, view.envelopeLufsShortTerm - shortTermDecay));

    view.historyLeft[view.head] = view.envelopeLeft;
    view.historyRight[view.head] = view.envelopeRight;
    view.historySum[view.head] = view.envelopeSum;
    view.historyDifference[view.head] = view.envelopeDifference;
    view.historyNormalizedLeft[view.head] = view.normalizedLeft;
    view.historyNormalizedRight[view.head] = view.normalizedRight;
    view.historyNormalizedSum[view.head] = view.normalizedSum;
    view.historyNormalizedDifference[view.head] = view.normalizedDifference;
    view.historyLufsMomentary[view.head] = view.envelopeLufsMomentary;
    view.historyLufsShortTerm[view.head] = view.envelopeLufsShortTerm;
    view.historyLufsIntegrated[view.head] = integratedLevel;
    view.historyPhase[view.head] = phaseLevel;

    pyramidPush(view);

    view.head = (view.head + 1) % view.bufferSize;
    if (view.count < view.bufferSize) view.count++;
  }

  if (leftLevel >= 0) view.clipCountLeft++;
  if (rightLevel >= 0) view.clipCountRight++;

  if (leftLevel > view.peakMaximumLeft) view.peakMaximumLeft = leftLevel;
  if (rightLevel > view.peakMaximumRight) view.peakMaximumRight = rightLevel;
  if (momentaryLevel > view.lufsMaximumMomentary) view.lufsMaximumMomentary = momentaryLevel;
}
