/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks the K-weighting of assembly/ (WebAssembly) and of web/dsp/k-weighting.ts against ITU-R BS.1770-4, and the
 * momentary and short-term loudness against two known signals.
 *
 * Why: the shelf was at 1500 hertz, so the meter read about 0.25 decibels high at 997 hertz.
 * The expected values are the recommendation's: tables 1 and 2 (the coefficients at 48 kilohertz); a 997 hertz sine at 0 dBFS
 * (decibels relative to full scale) in one channel reads −3.01 LUFS (Loudness Units relative to Full Scale); and
 * EBU (European Broadcasting Union) Tech 3341 test 1: a stereo 1 kilohertz sine at −23 dBFS reads −23.0 LUFS.
 * Run: node SUB MODULE - Loudness.WBSps.ca/test/check-k-weighting.mjs (from the XTM (Ward-Beck XTM console); module-test.mjs runs it).
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleFolder = join(dirname(fileURLToPath(import.meta.url)), '..');
const compiler = join(moduleFolder, '..', 'node_modules', 'assemblyscript', 'bin', 'asc.js');
const scratch = mkdtempSync(join(tmpdir(), 'k-weighting-'));
const bad = [];
const near = (what, actual, expected, tolerance) => {
  if (!(Math.abs(actual - expected) <= tolerance)) bad.push(`${what}: ${actual}, expected ${expected}`);
};

/** BS.1770-4 tables 1 and 2: b0 b1 b2 a1 a2 of the shelf, then of the high pass, at 48 kilohertz. */
const TABLES = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585,
  1, -2, 1, -1.99004745483398, 0.99007225036621];

try {
  const compiled = join(scratch, 'harness.wasm');
  execFileSync(process.execPath, [compiler, join(moduleFolder, 'test', 'k-weighting-harness.ts'), '--outFile', compiled, '--runtime', 'stub'], { stdio: 'inherit' });
  const module = new WebAssembly.Module(readFileSync(compiled));
  /** A fresh instance, so that no filter keeps the signal of the check before. */
  const fresh = () => new WebAssembly.Instance(module, { env: { abort: () => { throw new Error('abort'); } } }).exports;

  TABLES.forEach((expected, index) => near(`assembly coefficient ${index}`, fresh().coefficient(48000, index), expected, 1e-9));
  for (const sampleRate of [44100, 48000, 96000]) {
    const oneChannel = fresh();
    oneChannel.play(sampleRate, 1, 0, 997, 30);
    near(`${sampleRate} Hz, 0 dBFS one channel, momentary`, oneChannel.momentaryLoudness(), -3.01, 0.03);
    near(`${sampleRate} Hz, 0 dBFS one channel, short-term`, oneChannel.shortTermLoudness(), -3.01, 0.03);
    const stereo = fresh();
    const amplitude = Math.pow(10, -23 / 20);
    stereo.play(sampleRate, amplitude, amplitude, 1000, 30);
    near(`${sampleRate} Hz, −23 dBFS stereo, momentary`, stereo.momentaryLoudness(), -23, 0.1);
    near(`${sampleRate} Hz, −23 dBFS stereo, short-term`, stereo.shortTermLoudness(), -23, 0.1);
  }

  const { computeLoudnessWeightingCoefficients } = await import(join(moduleFolder, 'web', 'dsp', 'k-weighting.ts'));
  const engine = {};
  computeLoudnessWeightingCoefficients(engine, 48000);
  const script = ['shelfFilter', 'highPassFilter'].flatMap((stage) => ['Feedforward0', 'Feedforward1', 'Feedforward2', 'Feedback1', 'Feedback2'].map((part) => engine[stage + part]));
  TABLES.forEach((expected, index) => near(`k-weighting.ts coefficient ${index}`, script[index], expected, 1e-9));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
console.log('K-weighting: the BS.1770 coefficients at 48 kHz; −3.01 and −23 LUFS momentary and short-term at 44.1, 48 and 96 kHz');
