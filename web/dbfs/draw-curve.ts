/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of one history trace: one point for each pixel column, with an optional fill to the floor.
 *
 * Why: each trace uses the same sampling, so that no trace drifts or shimmers. Used by: traces.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { type TraceWindow, sampleIndexAt } from './trace-window';
import { pyramidSample } from './pyramid';

/**
 * Samples one history trace: one y for each fixed pixel column, from rightEdge (c = 0) to the left (c = columnCount).
 * Writes the vertical positions into out (grown when short) and gives it; the column count is rightEdge - leftEdge + 1.
 *
 * Why: points at fixed columns do not move sideways as the graph scrolls. Squeezed columns use the pyramid, so
 * they do not shimmer. The 2D path (drawCurve) and the WebGL path (gl-traces.ts) draw the same points.
 * Optional: a blend into the time-normalized trace (historyNormalised).
 */
export function sampleCurve(
  view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, history: Float32Array, historyNormalised: Float32Array | null, out: Float32Array
): Float32Array {
  const { paddingLeft, plotWidth, rightEdge, bufferLength, decibelsToVertical } = layout;
  const { leftEdge, targetSamples, startIndex, spanSeconds } = traceWindow;
  const columnCount = rightEdge - leftEdge;
  if (out.length < columnCount + 1) out = new Float32Array(columnCount + 1);

  // One point for each fixed pixel column, with linear interpolation between samples.
  // The points do not drift sideways, and there is no aliasing from decimation.
  const absoluteBase = view.absoluteCount - targetSamples; // The absolute index of k = 0.
  const levelsReady = view.pyramid.has(history) && view.pyramidFor === view.historyLeft;

  for (let canvas = 0; canvas <= columnCount; canvas++) {
    const column = rightEdge - canvas;
    const [clampedIndex, fraction] = sampleIndexAt(view, layout, traceWindow, column);
    // The column covers [pixels - 0.5, pixels + 0.5] on the screen, that is [kLo, kHi] in samples.
    const lowestIndex = sampleIndexAt(view, layout, traceWindow, column - 0.5)[0];
    const highestIndex = sampleIndexAt(view, layout, traceWindow, column + 0.5)[0];
    const samplesPerPixel = highestIndex - lowestIndex;                         // The samples for each pixel at this column.
    const compressed = levelsReady && samplesPerPixel > 1.5;
    const horizontalFraction = 1 - Math.max(0, Math.min(1, (column - paddingLeft) / plotWidth)); // 0 = right (newest), 1 = left (oldest).
    const aMid = absoluteBase + clampedIndex;

    const lowerIndex = Math.floor(clampedIndex);
    const upperIndex = Math.min(targetSamples - 1, lowerIndex + 1);
    const remainder = clampedIndex - lowerIndex;
    const lowerSlot = (startIndex + lowerIndex) % bufferLength;
    const upperSlot = (startIndex + upperIndex) % bufferLength;

    // A squeezed column: the maximum of fixed absolute blocks (no shimmer).
    // A column that is not squeezed (maximum 1.5 samples for each pixel): interpolation between samples.
    let level = compressed
      ? pyramidSample(view, history, aMid, samplesPerPixel, horizontalFraction)
      : history[lowerSlot] * (1 - remainder) + history[upperSlot] * remainder;
    const normalisedAt = (normalised: Float32Array): number => compressed && view.pyramid.has(normalised)
      ? pyramidSample(view, normalised, aMid, samplesPerPixel, horizontalFraction)
      : normalised[lowerSlot] * (1 - remainder) + normalised[upperSlot] * remainder;

    if (historyNormalised) {
      if (traceWindow.warped) {
        // The log and super-log modes:
        // In the right zone (u <= 0.05, the recent audio), the trace shows the instant peaks.
        // To the left (u > 0.05), a smoothstep mixes it into the 400 milliseconds time-normalized trace.
        if (fraction > 0.05) {
          const blend = Math.min(1.0, (fraction - 0.05) / 0.35);
          const smoothedBlend = blend * blend * (3 - 2 * blend);
          const normalisedValue = normalisedAt(historyNormalised);
          level = level * (1 - smoothedBlend) + normalisedValue * smoothedBlend;
        }
      } else {
        // The linear mode:
        // When there are more than 4 samples for each pixel, mix the trace into the time-normalized trace.
        const samplesPerPixel = (spanSeconds * view.captureSpeed) / plotWidth;
        if (samplesPerPixel > 4) {
          const blend = Math.min(1.0, (samplesPerPixel - 4) / 8);
          const normalisedValue = normalisedAt(historyNormalised);
          level = level * (1 - blend) + normalisedValue * blend;
        }
      }
    }

    out[canvas] = decibelsToVertical(level);
  }
  return out;
}

/** The vertical positions of the 2D path, kept between frames. Why: no new array in each frame. */
let verticals: Float32Array = new Float32Array(2048);

/**
 * Draws one history trace on a 2D context, one point for each fixed pixel column (sampleCurve), with an optional
 * fill to the floor.
 *
 * Why: the 2D path, when WebGL2 on a GPU (Graphics Processing Unit) is not there (GlBatch.on gives null) or its context is lost.
 */
export function drawCurve(
  view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, traceWindow: TraceWindow,
  history: Float32Array, strokeColour: string | CanvasGradient | null, fillColour: string | CanvasGradient | null,
  lineWidth: number, doFill: boolean = true, _fadeChannels: boolean = false, historyNormalised: Float32Array | null = null
): void {
  const { pixelRatio, paddingTop, plotHeight, rightEdge } = layout;
  const { leftEdge } = traceWindow;
  drawing.beginPath();
  if (leftEdge >= rightEdge) return;
  const columnCount = rightEdge - leftEdge;
  verticals = sampleCurve(view, layout, traceWindow, history, historyNormalised, verticals);
  drawing.moveTo(rightEdge, verticals[0]!);
  for (let canvas = 1; canvas <= columnCount; canvas++) drawing.lineTo(rightEdge - canvas, verticals[canvas]!);

  if (strokeColour) {
    drawing.strokeStyle = strokeColour;
    drawing.lineWidth = lineWidth * pixelRatio;
    drawing.stroke();
  }

  if (doFill && fillColour) {
    const bottom = paddingTop + plotHeight;
    drawing.lineTo(leftEdge, bottom);
    drawing.lineTo(rightEdge, bottom);
    drawing.closePath();
    drawing.fillStyle = fillColour;
    drawing.fill();
  }
}
