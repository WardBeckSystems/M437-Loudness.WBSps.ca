/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks the loudness range (LRA (Loudness Range)) of web/dsp/loudness.ts with known short-term series (XTM (Ward-Beck XTM console)#80).
 *
 * Why: the LRA once sorted its whole history for each block, and the history held only 0.5 s. This check fails when it
 * holds more than 5 minutes, when the absolute (−70 LUFS) or the relative (−20 LU) gate does not apply, or when the sorted
 * history gives a different LRA from a full sort. test/check-bs1770.mjs checks that one value comes each 100 milliseconds.
 * Run: node SUB MODULE - Loudness.WBSps.ca/test/check-lra.mjs (from the XTM; module-test.mjs runs it).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dsp = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'dsp');
const loudness = await import(join(dsp, 'loudness.ts'));
const bad = [];

/** Pushes `seconds` of the function levelAt(time), one value each 100 milliseconds. */
const play = (range, seconds, levelAt) => {
  for (let step = 0; step < seconds * 10; step++) range.add(levelAt(step / 10));
};
/** The LRA with a full sort (EBU (European Broadcasting Union) Tech 3342, the same percentile index), as a reference. */
const reference = (values) => {
  const meanEnergy = values.reduce((sum, value) => sum + Math.pow(10, (value + 0.691) / 10), 0) / values.length;
  const gate = -0.691 + 10 * Math.log10(meanEnergy) - 20;
  const gated = values.filter((value) => value >= gate).sort((first, second) => first - second);
  if (gated.length < 10) return 0;
  return gated[Math.round((gated.length - 1) * 0.95)] - gated[Math.round((gated.length - 1) * 0.10)];
};
const near = (sum, second, tolerance = 1e-9) => Math.abs(sum - second) <= tolerance;

// 1. A steady −23 LUFS (Loudness Units relative to Full Scale) for 20 s: LRA 0.
{
  const range = new loudness.LoudnessRange();
  play(range, 20, () => -23);
  if (range.history.length !== 200) bad.push(`steady 20 s: ${range.history.length} values, not 200`);
  if (range.value !== 0) bad.push(`steady: LRA ${range.value}, not 0`);
}

// 2. A ramp from −30 to −20 LUFS over 60 s: LRA = p95 − p10 of a uniform spread, about 8.5 LU.
{
  const range = new loudness.LoudnessRange();
  play(range, 60, (time) => -30 + (10 * time) / 60);
  if (!near(range.value, reference(range.history))) bad.push(`ramp: LRA ${range.value} != reference ${reference(range.history)}`);
  if (Math.abs(range.value - 8.5) > 0.2) bad.push(`ramp: LRA ${range.value.toFixed(2)}, not about 8.5 LU`);
}

// 3. The relative gate: 30 s at −20 and −24 LUFS, then 30 s at −50 LUFS (30 LU down). The quiet part does not count.
{
  const range = new loudness.LoudnessRange();
  play(range, 30, (time) => (Math.floor(time) % 2 ? -20 : -24));
  play(range, 30, () => -50);
  if (Math.abs(range.value - 4) > 1e-9) bad.push(`gate: LRA ${range.value}, not 4 LU (the -50 LUFS part must be gated out)`);
}

// 4. The absolute gate: what is not above −70 LUFS does not go in.
{
  const range = new loudness.LoudnessRange();
  play(range, 5, () => -70);
  if (range.history.length) bad.push(`silence: ${range.history.length} values went in`);
}

// 5. Maximum 5 minutes: 400 s of random values keep 3000; the sorted copy and the LRA agree with a full sort.
{
  const range = new loudness.LoudnessRange();
  let seed = 7;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  play(range, 400, () => -40 + 25 * random());
  if (range.history.length !== loudness.LRA_HISTORY_MOST) bad.push(`cap: ${range.history.length} values, not ${loudness.LRA_HISTORY_MOST}`);
  const sorted = [...range.history].sort((first, second) => first - second);
  if (sorted.some((value, index) => value !== range.sorted[index])) bad.push('cap: sorted is not the sorted history');
  if (!near(range.value, reference(range.history), 1e-6)) bad.push(`random: LRA ${range.value} != reference ${reference(range.history)}`);
}

if (bad.length) {
  console.error('check-lra: FAIL\n  ' + bad.join('\n  '));
  process.exit(1);
}
console.log('check-lra: ok (5 min cap, absolute and relative gate, sorted history = full sort)');
