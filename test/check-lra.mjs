/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks the loudness range (LRA (Loudness Range)) of web/dsp/loudness.ts with known short-term series (XTM (Ward-Beck XTM console)#80).
 *
 * Why: the history took one value for each block (2.7 milliseconds), so it held only 0.5 s, and the LRA sorted it for each
 * block. This check fails when the history does not take one value each 100 milliseconds of audio, when it holds more than
 * 5 minimum, when the relative gate (−20 LU) does not apply, or when the sorted history gives a different LRA from a full
 * sort.
 * Run: node SUB MODULE - Loudness.WBSps.ca/test/check-lra.mjs (from the XTM; module-test.mjs runs it).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dsp = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'dsp');
const loudness = await import(join(dsp, 'loudness.ts'));
const bad = [];

/** Gives an empty LufsState (only the LRA fields). */
const fresh = () => ({ sumEnergy: 0, blockCount: 0, shortTermHistory: [], shortTermSorted: [], shortTermSumOfEnergies: 0, shortTermAge: 0, lra: 0 });
/** Pushes `sec` seconds of the value function(t) in blocks of 1024 frames at 48 kHz. */
const play = (st, seconds, levelAt) => {
  const elapsedSeconds = 1024 / 48000;
  for (let time = 0; time < seconds; time += elapsedSeconds) loudness.pushShortTerm(st, levelAt(time), elapsedSeconds);
};
/** The LRA with a full sort (EBU (European Broadcasting Union) Tech 3342, the same percentile index), as a reference. */
const reference = (values) => {
  const meanEnergy = values.reduce((sum, value) => sum + Math.pow(10, (value + 0.691) / 10), 0) / values.length;
  const gate = -0.691 + 10 * Math.log10(meanEnergy) - 20;
  const gated = values.filter((value) => value >= gate).sort((sum, second) => sum - second);
  if (gated.length < 10) return 0;
  return gated[Math.min(gated.length - 1, Math.floor(gated.length * 0.95))] - gated[Math.floor(gated.length * 0.10)];
};
const near = (sum, second, tolerance = 1e-9) => Math.abs(sum - second) <= tolerance;

// 1. A steady −23 LUFS (Loudness Units relative to Full Scale) for 20 s: 10 values each second (200 ± 1), LRA 0.
{
  const st = fresh();
  play(st, 20, () => -23);
  if (Math.abs(st.shortTermHistory.length - 200) > 1) bad.push(`steady 20 s: ${st.shortTermHistory.length} values, not 200`);
  if (st.lra !== 0) bad.push(`steady: LRA ${st.lra}, not 0`);
}

// 2. A ramp from −30 to −20 LUFS over 60 s: LRA = p95 − p10 of a uniform spread, about 8.5 LU.
{
  const st = fresh();
  play(st, 60, (time) => -30 + (10 * time) / 60);
  if (!near(st.lra, reference(st.shortTermHistory))) bad.push(`ramp: LRA ${st.lra} != reference ${reference(st.shortTermHistory)}`);
  if (Math.abs(st.lra - 8.5) > 0.2) bad.push(`ramp: LRA ${st.lra.toFixed(2)}, not about 8.5 LU`);
}

// 3. The relative gate: 30 s at −20 and −24 LUFS, then 30 s at −50 LUFS (30 LU down). The quiet part does not count.
{
  const st = fresh();
  play(st, 30, (time) => (Math.floor(time) % 2 ? -20 : -24));
  play(st, 30, () => -50);
  if (Math.abs(st.lra - 4) > 1e-9) bad.push(`gate: LRA ${st.lra}, not 4 LU (the -50 LUFS part must be gated out)`);
}

// 4. Silence (the -60 LUFS floor) does not go in.
{
  const st = fresh();
  play(st, 5, () => -60);
  if (st.shortTermHistory.length) bad.push(`silence: ${st.shortTermHistory.length} values went in`);
}

// 5. Maximum. 5 minimum: 400 s of random values keep 3000; the sorted copy and the LRA agree with a full sort.
{
  const st = fresh();
  let seed = 7;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  play(st, 400, () => -40 + 25 * random());
  if (st.shortTermHistory.length !== loudness.LRA_HISTORY_MOST) bad.push(`cap: ${st.shortTermHistory.length} values, not ${loudness.LRA_HISTORY_MOST}`);
  const sorted = [...st.shortTermHistory].sort((sum, second) => sum - second);
  if (sorted.some((value, index) => value !== st.shortTermSorted[index])) bad.push('cap: shortTermSorted is not the sorted history');
  if (!near(st.lra, reference(st.shortTermHistory), 1e-6)) bad.push(`random: LRA ${st.lra} != reference ${reference(st.shortTermHistory)}`);
  loudness.clearLufsAccumulators(Object.assign(st, { stage1: [], stage2: [] }));
  if (st.shortTermHistory.length || st.shortTermSorted.length || st.shortTermSumOfEnergies || st.lra) bad.push('clear: the LRA history stays');
}

if (bad.length) {
  console.error('check-lra: FAIL\n  ' + bad.join('\n  '));
  process.exit(1);
}
console.log('check-lra: ok (100 ms steps, 5 min cap, relative gate, sorted history = full sort)');
