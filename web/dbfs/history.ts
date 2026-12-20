/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ring buffers of the scope's history: the allocation, the clear and the push of samples at the capture speed.
 *
 * Why: the history is the data of the scope. It is a separate file from the drawing (render.ts, draw-curve.ts).
 * Used by: dbfs-view.ts.
 */
import type { DbfsView } from '../dbfs-view';
import { pyrPush } from './pyramid';

/** Makes each history ring buffer again with n entries (levels at −60, phase at +1). Why: the constructor and resizeBuffer need empty buffers. */
export function allocHistories(v: DbfsView, n: number): void {
  v.historyLeft = new Float32Array(n).fill(-60);
  v.historyRight = new Float32Array(n).fill(-60);
  v.historySum = new Float32Array(n).fill(-60);
  v.historyDifference = new Float32Array(n).fill(-60);
  v.historyNormalizedLeft = new Float32Array(n).fill(-60);
  v.historyNormalizedRight = new Float32Array(n).fill(-60);
  v.historyNormalizedSum = new Float32Array(n).fill(-60);
  v.historyNormalizedDifference = new Float32Array(n).fill(-60);
  v.historyLufsMomentary = new Float32Array(n).fill(-60);
  v.historyLufsShortTerm = new Float32Array(n).fill(-60);
  v.historyLufsIntegrated = new Float32Array(n).fill(-60);
  v.historyPhase = new Float32Array(n).fill(1.0);
}

/** Changes the size of the ring buffers and empties them. Why: a new capture speed or length needs a new size. */
export function resizeBuffer(v: DbfsView, newSize: number): void {
  if (v.bufferSize === newSize) return;
  v.bufferSize = newSize;
  allocHistories(v, newSize);
  v.head = 0;
  v.count = 0;
  v.lastPushTime = 0;
  v.pushAccumulator = 0;
  v.graphDirty = true;
}

/** Empties the history, the envelopes, the maxima and the clip counts. Why: the scope's CLEAR starts the scope again. */
export function clearHistory(v: DbfsView): void {
  v.head = 0;
  v.count = 0;
  v.lastPushTime = 0;
  v.pushAccumulator = 0;
  v.historyLeft.fill(-60);
  v.historyRight.fill(-60);
  v.historySum.fill(-60);
  v.historyDifference.fill(-60);
  v.historyNormalizedLeft.fill(-60);
  v.historyNormalizedRight.fill(-60);
  v.historyNormalizedSum.fill(-60);
  v.historyNormalizedDifference.fill(-60);
  v.historyLufsMomentary.fill(-60);
  v.historyLufsShortTerm.fill(-60);
  v.historyLufsIntegrated.fill(-60);
  v.envelopeLeft = -60;
  v.envelopeRight = -60;
  v.envelopeSum = -60;
  v.envelopeDifference = -60;
  v.envelopeLufsMomentary = -60;
  v.envelopeLufsShortTerm = -60;
  v.normalizedLeft = -60;
  v.normalizedRight = -60;
  v.normalizedSum = -60;
  v.normalizedDifference = -60;
  v.peakMaximumLeft = -60;
  v.peakMaximumRight = -60;
  v.lufsMaximumMomentary = -60;
  v.clipCountLeft = 0;
  v.clipCountRight = 0;
  v.graphDirty = true;
}

/**
 * Adds the current levels to the history at the capture speed, with a peak envelope on each trace.
 *
 * Why: the meters give one value for each frame. The scope records samples at its own speed (captureSpeed),
 * so this function adds 0 … 24 samples for each call.
 */
export function pushSample(v: DbfsView, dbL: number, dbR: number, lufsM: number, lufsS: number, phase: number, dbSum: number, dbDiff: number, lufsI: number): void {
  const now = performance.now();
  if (!v.lastPushTime) {
    v.lastPushTime = now;
    v.pushAccumulator = 0;
  }
  const dt = Math.max(0.0005, Math.min(0.25, (now - v.lastPushTime) / 1000));
  v.lastPushTime = now;
  v.pushAccumulator = (v.pushAccumulator || 0) + dt;

  const sampleDt = 1 / v.captureSpeed;
  const steps = Math.floor(v.pushAccumulator / sampleDt);
  if (steps <= 0) return;
  v.pushAccumulator -= steps * sampleDt;
  if (v.pushAccumulator > sampleDt * 24) v.pushAccumulator = 0;
  const runSteps = Math.min(steps, 24);

  const vL = isFinite(dbL) ? Math.max(-60, Math.min(0, dbL)) : -60;
  const vR = isFinite(dbR) ? Math.max(-60, Math.min(0, dbR)) : -60;
  const vSum = isFinite(dbSum) ? Math.max(-60, Math.min(6.02, dbSum)) : -60;
  const vDiff = isFinite(dbDiff) ? Math.max(-60, Math.min(6.02, dbDiff)) : -60;
  const vM = isFinite(lufsM) ? Math.max(-60, Math.min(0, lufsM)) : -60;
  const vS = isFinite(lufsS) ? Math.max(-60, Math.min(0, lufsS)) : -60;
  const vI = isFinite(lufsI) ? Math.max(-60, Math.min(0, lufsI)) : -60;
  const vP = isFinite(phase) ? Math.max(-1, Math.min(1, phase)) : 1.0;

  // The peak envelope: an instant attack and a release of approx. 75 dB/s.
  const decay = 75 * sampleDt;
  const alphaNorm = 1.0 - Math.exp(-sampleDt / 0.400);
  const decayM = 30 * sampleDt;
  const decayS = 10 * sampleDt;

  for (let s = 0; s < runSteps; s++) {
    v.envelopeLeft = (vL >= v.envelopeLeft) ? vL : Math.max(-60, v.envelopeLeft - decay);
    v.envelopeRight = (vR >= v.envelopeRight) ? vR : Math.max(-60, v.envelopeRight - decay);
    v.envelopeSum = (vSum >= v.envelopeSum) ? vSum : Math.max(-60, v.envelopeSum - decay);
    v.envelopeDifference = (vDiff >= v.envelopeDifference) ? vDiff : Math.max(-60, v.envelopeDifference - decay);

    // The time-normalized traces. They use the 400 ms window of the BS.1770 momentary loudness.
    v.normalizedLeft += alphaNorm * (v.envelopeLeft - v.normalizedLeft);
    v.normalizedRight += alphaNorm * (v.envelopeRight - v.normalizedRight);
    v.normalizedSum += alphaNorm * (v.envelopeSum - v.normalizedSum);
    v.normalizedDifference += alphaNorm * (v.envelopeDifference - v.normalizedDifference);

    // The envelope of the loudness traces.
    v.envelopeLufsMomentary = (v.envelopeLufsMomentary === undefined || v.count === 0) ? vM : ((vM >= v.envelopeLufsMomentary) ? vM : Math.max(-60, v.envelopeLufsMomentary - decayM));
    v.envelopeLufsShortTerm = (v.envelopeLufsShortTerm === undefined || v.count === 0) ? vS : ((vS >= v.envelopeLufsShortTerm) ? vS : Math.max(-60, v.envelopeLufsShortTerm - decayS));

    v.historyLeft[v.head] = v.envelopeLeft;
    v.historyRight[v.head] = v.envelopeRight;
    v.historySum[v.head] = v.envelopeSum;
    v.historyDifference[v.head] = v.envelopeDifference;
    v.historyNormalizedLeft[v.head] = v.normalizedLeft;
    v.historyNormalizedRight[v.head] = v.normalizedRight;
    v.historyNormalizedSum[v.head] = v.normalizedSum;
    v.historyNormalizedDifference[v.head] = v.normalizedDifference;
    v.historyLufsMomentary[v.head] = v.envelopeLufsMomentary;
    v.historyLufsShortTerm[v.head] = v.envelopeLufsShortTerm;
    v.historyLufsIntegrated[v.head] = vI;
    v.historyPhase[v.head] = vP;

    pyrPush(v);

    v.head = (v.head + 1) % v.bufferSize;
    if (v.count < v.bufferSize) v.count++;
  }

  if (vL >= 0) v.clipCountLeft++;
  if (vR >= 0) v.clipCountRight++;

  if (vL > v.peakMaximumLeft) v.peakMaximumLeft = vL;
  if (vR > v.peakMaximumRight) v.peakMaximumRight = vR;
  if (vM > v.lufsMaximumMomentary) v.lufsMaximumMomentary = vM;
}
