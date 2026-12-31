/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The loudness standards of the scope's target and limit: EBU (European Broadcasting Union) R128 and ATSC (Advanced
 * Television Systems Committee) A/85.
 *
 * Why: the two differ in the target, the true peak limit and the name of the unit. The measurement is the same
 * (ITU-R BS.1770), so this changes only what the scope shows. The M437 PROGRAMME reading of the Tap is A/85 always.
 * Used by: grid-levels.ts, hud-readout.ts, saved-options.ts. No imports, so Node can load it.
 */

export type LoudnessStandardName = 'a85' | 'r128';

export interface LoudnessStandard {
  /** The target loudness. */
  target: number;
  /** The most true peak, decibels true peak. */
  truePeakLimit: number;
  /** A/85 calls the unit LKFS (Loudness K-weighted relative to Full Scale), R128 LUFS (Loudness Units relative to Full Scale): the same scale. */
  unit: 'LKFS' | 'LUFS';
  /** The hint under the target on the scale, with the tolerance where the standard gives one. */
  hint: string;
}

export const LOUDNESS_STANDARDS: Record<LoudnessStandardName, LoudnessStandard> = {
  a85: { target: -24, truePeakLimit: -2, unit: 'LKFS', hint: 'A/85 ±2' },
  r128: { target: -23, truePeakLimit: -1, unit: 'LUFS', hint: 'R128' }
};

/** Gives the standard's name for a saved text; A/85 when it is none (the scope's −24 broadcast line). */
export function loudnessStandardName(saved: unknown): LoudnessStandardName {
  return saved === 'r128' ? 'r128' : 'a85';
}
