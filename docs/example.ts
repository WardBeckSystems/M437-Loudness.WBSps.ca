// The loudness of 1 s of a 1 kHz tone at -18 dBFS on the left and right channels: -18 LUFS (Loudness Units relative to Full Scale).
// The functions take the engine as a plain object, so they run with no page and no audio card.
import { computeLoudnessWeightingCoefficients, shelfFilterStep, highPassFilterStep } from '../web/dsp/k-weighting.ts';
import { toLufs } from '../web/dsp/loudness.ts';

const sampleRate = 48000, engine: any = {};
computeLoudnessWeightingCoefficients(engine, sampleRate);
const shelf = { x1: 0, x2: 0, y1: 0, y2: 0 }, pass = { x1: 0, x2: 0, y1: 0, y2: 0 };
let energy = 0;
for (let index = 0; index < sampleRate; index++) {
  const sample = 10 ** (-18 / 20) * Math.sin(2 * Math.PI * 1000 * index / sampleRate);
  energy += highPassFilterStep(engine, pass, shelfFilterStep(engine, shelf, sample)) ** 2 / sampleRate;
}
console.log(toLufs(2 * energy).toFixed(1)); // two channels: -18.0
