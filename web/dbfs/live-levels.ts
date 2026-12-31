/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live levels of one telemetry frame, and the record of the signal for the warning after 10 s without a signal.
 *
 * Why: the push, the HUD and the warning use the same levels. Used by: render.ts, hud-readout.ts (the type).
 */
import type { DbfsView } from '../dbfs-view';
import type { MeterFrameTelemetry } from '../../../src/types/telemetry';

/** The live levels of one frame: dBFS (−60 … 0) and LUFS (Loudness Units relative to Full Scale), the LRA (Loudness Range) in LU, the phase correlation (−1 … +1). */
export interface LiveLevels {
  liveLeft: number;
  liveRight: number;
  liveSum: number;
  liveDifference: number;
  liveLufsMomentary: number;
  liveLufsShortTerm: number;
  liveLufsIntegrated: number;
  liveLra: number;
  livePhase: number;
}

/** Gets the live levels from a telemetry frame. It calculates the sum and the difference when the frame has none. Why: renderFrame pushes them into the history. */
export function extractLiveLevels(levels: MeterFrameTelemetry): LiveLevels {
  const dbfs = levels.dbfs || [-60, -60, -60, -60];
  const liveLeft = isFinite(dbfs[0]) ? Math.max(-60, dbfs[0]) : -60;
  const liveRight = isFinite(dbfs[1]) ? Math.max(-60, dbfs[1]) : -60;
  let liveSum = -60;
  let liveDifference = -60;

  if (typeof dbfs[2] === 'number' && isFinite(dbfs[2])) {
    liveSum = Math.max(-60, dbfs[2]);
  } else {
    const leftPower = Math.pow(10, liveLeft / 20);
    const rightPower = Math.pow(10, liveRight / 20);
    const correlation = (levels && typeof levels.phaseCorrelation === 'number') ? levels.phaseCorrelation : 1.0;
    const sumPower = Math.sqrt(Math.max(0, leftPower * leftPower + rightPower * rightPower + 2 * leftPower * rightPower * correlation)) * 0.5;
    liveSum = sumPower > 1e-6 ? 20 * Math.log10(sumPower) : -60;
  }

  if (typeof dbfs[3] === 'number' && isFinite(dbfs[3])) {
    liveDifference = Math.max(-60, dbfs[3]);
  } else {
    const leftPower = Math.pow(10, liveLeft / 20);
    const rightPower = Math.pow(10, liveRight / 20);
    const correlation = (levels && typeof levels.phaseCorrelation === 'number') ? levels.phaseCorrelation : 1.0;
    const differencePower = Math.sqrt(Math.max(0, leftPower * leftPower + rightPower * rightPower - 2 * leftPower * rightPower * correlation)) * 0.5;
    liveDifference = differencePower > 1e-6 ? 20 * Math.log10(differencePower) : -60;
  }

  const loudness = levels.lufs || {};
  const liveLufsMomentary = isFinite(loudness.momentary) ? Math.max(-60, loudness.momentary) : -60;
  const liveLufsShortTerm = isFinite(loudness.shortTerm) ? Math.max(-60, loudness.shortTerm) : -60;
  const liveLufsIntegrated = (typeof loudness.integrated === 'number' && isFinite(loudness.integrated) && loudness.integrated > -60) ? loudness.integrated : -60;
  const liveLra = (typeof loudness.lra === 'number' && isFinite(loudness.lra)) ? loudness.lra : 0;
  const livePhase = (levels && typeof levels.phaseCorrelation === 'number') ? levels.phaseCorrelation : 1.0;

  return { liveLeft, liveRight, liveSum, liveDifference, liveLufsMomentary, liveLufsShortTerm, liveLufsIntegrated, liveLra, livePhase };
}

/** Records if a signal is present. After 10 s without a signal, it sets hasSignalLost. Why: drawSignalLossWarning shows the warning. */
export function trackSignal(view: DbfsView, levels: MeterFrameTelemetry, live: LiveLevels, now: number): void {
  const hasSignal = levels && (
    levels.hasAudio ||
    live.liveLeft > -58 || live.liveRight > -58 || live.liveSum > -55
  );
  if (hasSignal) {
    view.lastAudioTime = now;
    view.hasSignalLost = false;
  } else if (!view.lastAudioTime) {
    view.lastAudioTime = now;
  } else if (now - view.lastAudioTime >= 10000) {
    view.hasSignalLost = true;
  }
}
