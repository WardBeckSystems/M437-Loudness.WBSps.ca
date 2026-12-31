/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks the console's loudness meter (web/dsp/loudness.ts) against the published behaviour: ITU-R BS.1770, and the
 * minimum requirement signals of EBU (European Broadcasting Union) Tech 3341 (momentary, short-term, integrated, true
 * peak) and Tech 3342 (LRA (Loudness Range)) that can be made from sine tones.
 *
 * Not here: Tech 3341 case 6 (5.0 channels; the console meters stereo), cases 7 and 8 and Tech 3342 cases 5 and 6
 * (recorded programmes), and Tech 3341 cases 20 to 23 (files made at four times the sample rate).
 * The true peak is src/audio/engine/true-peak.ts of the XTM (Ward-Beck XTM console).
 * Run: node SUB MODULE - Loudness.WBSps.ca/test/check-bs1770.mjs (from the XTM; module-test.mjs runs it).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleFolder = join(dirname(fileURLToPath(import.meta.url)), '..');
const { LoudnessMeter } = await import(join(moduleFolder, 'web', 'dsp', 'loudness.ts'));
const { createTruePeakState, truePeakStep } = await import(join(moduleFolder, '..', 'src', 'audio', 'engine', 'true-peak.ts'));

const RATE = 48000;
const bad = [];
let checks = 0;
const near = (what, actual, expected, below = 0.1, above = below) => {
  checks++;
  if (!(actual >= expected - below && actual <= expected + above)) bad.push(`${what}: ${actual.toFixed(2)}, expected ${expected}`);
};

/** Gives `seconds` of a sine at `decibels` dBFS peak (−Infinity: silence). */
const tone = (decibels, seconds, frequency = 1000) => {
  const amplitude = 10 ** (decibels / 20);
  return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, index) => amplitude * Math.sin(2 * Math.PI * frequency * index / RATE));
};
/** Gives the segments [decibels, seconds] one after the other. */
const programme = (segments, frequency) => {
  const parts = segments.map(([decibels, seconds]) => tone(decibels, seconds, frequency));
  const whole = new Float32Array(parts.reduce((length, part) => length + part.length, 0));
  parts.reduce((at, part) => { whole.set(part, at); return at + part.length; }, 0);
  return whole;
};
/** Meters the same signal on left and right in blocks of `blockSamples`, and calls watch(meter, seconds) after each block. */
const play = (signal, watch, blockSamples = 1024) => {
  const meter = new LoudnessMeter(RATE);
  for (let at = 0; at < signal.length; at += blockSamples) {
    const block = signal.subarray(at, at + blockSamples);
    meter.add([block, block]);
    watch?.(meter, (at + block.length) / RATE);
  }
  return meter;
};

// BS.1770: 997 hertz at 0 dBFS reads −3.01 LKFS (Loudness K-weighted relative to Full Scale) in one front channel, 0.0 in both.
for (const rate of [44100, 48000, 96000]) {
  const sine = Float32Array.from({ length: rate * 5 }, (_, index) => Math.sin(2 * Math.PI * 997 * index / rate));
  const silence = new Float32Array(sine.length);
  for (const [name, channels, expected] of [['one channel', [sine, silence], -3.01], ['both channels', [sine, sine], 0]]) {
    const meter = new LoudnessMeter(rate);
    meter.add(channels);
    for (const [window, value] of [['momentary', meter.momentary()], ['short-term', meter.shortTerm()], ['integrated', meter.integrated()]]) {
      near(`${rate} Hz, ${name}, ${window}`, value, expected, 0.02);
    }
  }
}

// Tech 3341 cases 1 to 5.
for (const [number, level] of [[1, -23], [2, -33]]) {
  const meter = play(tone(level, 20));
  near(`3341 case ${number} momentary`, meter.momentary(), level);
  near(`3341 case ${number} short-term`, meter.shortTerm(), level);
  near(`3341 case ${number} integrated`, meter.integrated(), level);
}
near('3341 case 3 (relative gate)', play(programme([[-36, 10], [-23, 60], [-36, 10]])).integrated(), -23);
near('3341 case 4 (both gates)', play(programme([[-72, 10], [-36, 10], [-23, 60], [-36, 10], [-72, 10]])).integrated(), -23);
near('3341 case 5', play(programme([[-26, 20], [-20, 20.1], [-26, 20]])).integrated(), -23);

// Tech 3341 case 9: the short-term stays at −23 after 3 s.
{
  let lowest = Infinity, highest = -Infinity;
  play(programme(Array(5).fill([[-20, 1.34], [-30, 1.66]]).flat()), (meter, seconds) => {
    if (seconds < 3) return;
    lowest = Math.min(lowest, meter.shortTerm());
    highest = Math.max(highest, meter.shortTerm());
  });
  near('3341 case 9 lowest short-term', lowest, -23);
  near('3341 case 9 highest short-term', highest, -23);
}
/** Gives the maximum of the reading over the signal, read each 10 milliseconds. */
const maximumOf = (signal, read) => {
  let maximum = -Infinity;
  play(signal, (meter) => { maximum = Math.max(maximum, read(meter)); }, RATE / 100);
  return maximum;
};
// Cases 10, 11, 13, 14: the maximum short-term and momentary of one tone burst, at any position.
for (let index = 0; index < 20; index++) {
  near(`3341 case 10.${index} maximum short-term`, maximumOf(programme([[-Infinity, index * 0.15], [-23, 3], [-Infinity, 1]]), (meter) => meter.shortTerm()), -23);
  near(`3341 case 11.${index} maximum short-term`, maximumOf(programme([[-Infinity, index * 0.15], [-38 + index, 3], [-Infinity, 1]]), (meter) => meter.shortTerm()), -38 + index);
  near(`3341 case 13.${index} maximum momentary`, maximumOf(programme([[-Infinity, index * 0.02], [-23, 0.4], [-Infinity, 1]]), (meter) => meter.momentary()), -23);
  near(`3341 case 14.${index} maximum momentary`, maximumOf(programme([[-Infinity, index * 0.02], [-38 + index, 0.4], [-Infinity, 1]]), (meter) => meter.momentary()), -38 + index);
}
// Case 12: the momentary stays at −23 after 1 s.
{
  let lowest = Infinity, highest = -Infinity;
  play(programme(Array(25).fill([[-20, 0.18], [-30, 0.22]]).flat()), (meter, seconds) => {
    if (seconds < 1) return;
    lowest = Math.min(lowest, meter.momentary());
    highest = Math.max(highest, meter.momentary());
  }, RATE / 100);
  near('3341 case 12 lowest momentary', lowest, -23);
  near('3341 case 12 highest momentary', highest, -23);
}

// Tech 3341 cases 15 to 19: true peak, +0.2 / −0.4 decibels.
for (const [number, decibels, divisor, degrees, expected] of [[15, -6.02, 4, 0, -6], [16, -6.02, 4, 45, -6], [17, -6.02, 6, 60, -6], [18, -6.02, 8, 67.5, -6], [19, 2.98, 4, 45, 3]]) {
  const state = createTruePeakState();
  const amplitude = 10 ** (decibels / 20);
  let largest = 0;
  for (let index = 0; index < RATE; index++) {
    // A 10 milliseconds fade-in: a sine that starts with a step has true overshoot above its amplitude.
    const fade = Math.min(1, index / (RATE / 100));
    largest = Math.max(largest, truePeakStep(state, fade * amplitude * Math.sin(2 * Math.PI * index / divisor + degrees * Math.PI / 180)));
  }
  near(`3341 case ${number} true peak`, 20 * Math.log10(largest), expected, 0.4, 0.2);
}

// Tech 3342 cases 1 to 4: LRA ±1 LU.
for (const [number, levels, expected] of [[1, [-20, -30], 10], [2, [-20, -15], 5], [3, [-40, -20], 20], [4, [-50, -35, -20, -35, -50], 15]]) {
  near(`3342 case ${number} loudness range`, play(programme(levels.map((level) => [level, 20]))).loudnessRange(), expected, 1);
}

// One LRA value each 100 milliseconds once 3 s are full, and CLEAR starts again.
{
  const meter = play(tone(-23, 10));
  checks++;
  if (meter.range.history.length !== 71) bad.push(`LRA values in 10 s: ${meter.range.history.length}, not 71`);
  meter.reset();
  checks++;
  if (meter.integrated() !== -Infinity || meter.momentary() !== -Infinity || meter.loudnessRange() !== 0) bad.push('reset: a reading stays');
}

if (bad.length) {
  console.error('check-bs1770: FAIL\n  ' + bad.join('\n  '));
  process.exit(1);
}
console.log(`check-bs1770: ok (${checks} checks: BS.1770, EBU Tech 3341 and 3342)`);
