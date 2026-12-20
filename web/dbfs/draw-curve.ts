/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of one history trace: one point for each pixel column, with an optional fill to the floor.
 *
 * Why: each trace uses the same sampling, so that no trace drifts or shimmers. Used by: traces.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { type TraceWindow, kAtX } from './trace-window';
import { pyrSample } from './pyramid';

/**
 * Samples one history trace: one y for each fixed pixel column, from maxX (c = 0) to the left (c = numCols).
 * Writes the ys into out (grown when short) and gives it; the column count is maxX - minX + 1.
 *
 * Why: points at fixed columns do not move sideways as the graph scrolls. Squeezed columns use the pyramid, so
 * they do not shimmer. The 2D path (drawCurve) and the WebGL path (gl-traces.ts) draw the same points.
 * Optional: a blend into the time-normalized trace (histNorm).
 */
export function sampleCurve(
  v: DbfsView, L: ScopeLayout, win: TraceWindow, hist: Float32Array, histNorm: Float32Array | null, out: Float32Array
): Float32Array {
  const { padL, plotW, maxX, bufLen, dbToY } = L;
  const { minX, targetSamples, startIdx, capSec } = win;
  const numCols = maxX - minX;
  if (out.length < numCols + 1) out = new Float32Array(numCols + 1);

  // One point for each fixed pixel column, with linear interpolation between samples.
  // The points do not drift sideways, and there is no aliasing from decimation.
  const absBase = v.absoluteCount - targetSamples; // The absolute index of k = 0.
  const levelsReady = v.pyramid.has(hist) && v.pyramidFor === v.historyLeft;

  for (let c = 0; c <= numCols; c++) {
    const px = maxX - c;
    const [kClamped, u] = kAtX(v, L, win, px);
    // The column covers [px - 0.5, px + 0.5] on the screen, that is [kLo, kHi] in samples.
    const kLo = kAtX(v, L, win, px - 0.5)[0];
    const kHi = kAtX(v, L, win, px + 0.5)[0];
    const spp = kHi - kLo;                         // The samples for each pixel at this column.
    const compressed = levelsReady && spp > 1.5;
    const posX = 1 - Math.max(0, Math.min(1, (px - padL) / plotW)); // 0 = right (newest), 1 = left (oldest).
    const aMid = absBase + kClamped;

    const k0 = Math.floor(kClamped);
    const k1 = Math.min(targetSamples - 1, k0 + 1);
    const frac = kClamped - k0;
    const idx0 = (startIdx + k0) % bufLen;
    const idx1 = (startIdx + k1) % bufLen;

    // A squeezed column: the max. of fixed absolute blocks (no shimmer).
    // A column that is not squeezed (max. 1.5 samples for each pixel): interpolation between samples.
    let val = compressed
      ? pyrSample(v, hist, aMid, spp, posX)
      : hist[idx0] * (1 - frac) + hist[idx1] * frac;
    const normAt = (hn: Float32Array): number => compressed && v.pyramid.has(hn)
      ? pyrSample(v, hn, aMid, spp, posX)
      : hn[idx0] * (1 - frac) + hn[idx1] * frac;

    if (histNorm) {
      if (win.warped) {
        // The log and super-log modes:
        // In the right zone (u <= 0.05, the recent audio), the trace shows the instant peaks.
        // To the left (u > 0.05), a smoothstep mixes it into the 400 ms time-normalized trace.
        if (u > 0.05) {
          const b = Math.min(1.0, (u - 0.05) / 0.35);
          const smoothB = b * b * (3 - 2 * b);
          const normVal = normAt(histNorm);
          val = val * (1 - smoothB) + normVal * smoothB;
        }
      } else {
        // The linear mode:
        // When there are more than 4 samples for each pixel, mix the trace into the time-normalized trace.
        const samplesPerPx = (capSec * v.captureSpeed) / plotW;
        if (samplesPerPx > 4) {
          const b = Math.min(1.0, (samplesPerPx - 4) / 8);
          const normVal = normAt(histNorm);
          val = val * (1 - b) + normVal * b;
        }
      }
    }

    out[c] = dbToY(val);
  }
  return out;
}

/** The ys of the 2D path, kept between frames. Why: no new array in each frame. */
let ys2d: Float32Array = new Float32Array(2048);

/**
 * Draws one history trace on a 2D context, one point for each fixed pixel column (sampleCurve), with an optional
 * fill to the floor.
 *
 * Why: the 2D path, when WebGL2 on a GPU is not there (GlBatch.on gives null) or its context is lost.
 */
export function drawCurve(
  v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, win: TraceWindow,
  hist: Float32Array, strokeCol: string | CanvasGradient | null, fillCol: string | CanvasGradient | null,
  lineW: number, doFill: boolean = true, _fadeChannels: boolean = false, histNorm: Float32Array | null = null
): void {
  const { dpr, padT, plotH, maxX } = L;
  const { minX } = win;
  ctx.beginPath();
  if (minX >= maxX) return;
  const numCols = maxX - minX;
  ys2d = sampleCurve(v, L, win, hist, histNorm, ys2d);
  ctx.moveTo(maxX, ys2d[0]!);
  for (let c = 1; c <= numCols; c++) ctx.lineTo(maxX - c, ys2d[c]!);

  if (strokeCol) {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = lineW * dpr;
    ctx.stroke();
  }

  if (doFill && fillCol) {
    const bottomY = padT + plotH;
    ctx.lineTo(minX, bottomY);
    ctx.lineTo(maxX, bottomY);
    ctx.closePath();
    ctx.fillStyle = fillCol;
    ctx.fill();
  }
}
