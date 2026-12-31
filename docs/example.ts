// The loudness of 1 s of a 1 kHz tone at -18 dBFS on the left and right channels: -18 LUFS (Loudness Units relative to Full Scale).
// The meter takes raw samples, so it runs with no page and no audio card.
import { LoudnessMeter } from '../web/dsp/loudness.ts';

const sampleRate = 48000;
const tone = Float32Array.from({ length: sampleRate }, (_, index) => 10 ** (-18 / 20) * Math.sin(2 * Math.PI * 1000 * index / sampleRate));
const meter = new LoudnessMeter(sampleRate);
meter.add([tone, tone]);
console.log(meter.integrated().toFixed(1)); // two channels: -18.0
