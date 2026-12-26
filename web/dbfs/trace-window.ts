/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The range of samples that shows, and the change between an age and a screen x. Each trace uses them.
 *
 * Why: the traces, the phase plot and the hover readout must use the same x for the same sample.
 * Used by: graph.ts, draw-curve.ts, phase-plot.ts, traces.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';

/** The samples that show in this frame and the values of the time warp. Why: each trace draws from the same window. */
export interface TraceWindow {
  spanSeconds: number;
  beta: number;
  logBetaDenominator: number;
  warped: boolean;
  targetSamples: number;
  startIndex: number;
  leftEdge: number;
}

/** Gives the window of this frame, or null when fewer than 2 samples show (nothing to draw). Why: drawGraph needs it before the traces. */
export function computeTraceWindow(view: DbfsView, layout: ScopeLayout, spanSeconds: number, beta: number, logBetaDenominator: number): TraceWindow | null {
  const greatestSpanSamples = Math.round(spanSeconds * view.captureSpeed);
  const targetSamples = Math.min(view.count, greatestSpanSamples);
  if (targetSamples < 2) return null;

  const bufferLength = layout.bufferLength;
  const startIndex = (view.head - targetSamples + bufferLength) % bufferLength;
  const warped = isWarpedMode(view.timeMode);

  const ageToHorizontal = (fraction: number): number => {
    if (!warped) {
      return layout.paddingLeft + layout.plotWidth * (1 - fraction);
    } else {
      const warped = fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator;
      return layout.paddingLeft + layout.plotWidth * (1 - warped);
    }
  };

  // The screen position of the oldest sample that shows.
  const oldestAgeSeconds = (targetSamples - 1) / view.captureSpeed;
  const oldestFraction = Math.max(0, Math.min(1, oldestAgeSeconds / spanSeconds));
  const leftEdge = Math.round(ageToHorizontal(oldestFraction));

  return { spanSeconds, beta, logBetaDenominator, warped, targetSamples, startIndex, leftEdge };
}

/** Gives the sample position k (0 = the oldest that shows) at screen x, and the warp coordinate u (0 in linear mode). Why: drawCurve samples one value for each pixel column. */
export function sampleIndexAt(view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, horizontal: number): [number, number] {
  const normalisedHorizontal = Math.max(0, Math.min(1, (horizontal - layout.paddingLeft) / layout.plotWidth));
  let fraction;
  let warped = 0;
  if (!traceWindow.warped) {
    fraction = 1 - normalisedHorizontal;
  } else {
    warped = 1 - normalisedHorizontal;
    fraction = (Math.pow(1 + traceWindow.beta, warped) - 1) / traceWindow.beta;
  }
  const age = Math.max(0, Math.min(traceWindow.spanSeconds, fraction * traceWindow.spanSeconds));
  const sampleFraction = (traceWindow.targetSamples - 1) - age * view.captureSpeed;
  return [Math.max(0, Math.min(traceWindow.targetSamples - 1, sampleFraction)), warped];
}

/**
 * What each pixel column of one frame reads: columns are counted from the right edge (0 = the newest), and each holds its
 * sample position, its warp coordinate and the samples that it covers.
 */
export interface ColumnPositions {
  sampleIndex: Float64Array;
  warp: Float64Array;
  samplesPerPixel: Float64Array;
}

/** The column positions of the last window asked for, in buffers kept between frames. */
const columns: ColumnPositions = { sampleIndex: new Float64Array(0), warp: new Float64Array(0), samplesPerPixel: new Float64Array(0) };
/** The window and the layout that the column positions belong to. Why: each frame makes both again. */
let columnsWindow: TraceWindow | null = null;
let columnsLayout: ScopeLayout | null = null;

/**
 * Gives the column positions of this frame, computed once and read by each trace and by the phase plot.
 *
 * Why: the positions are the same for every trace, and each takes three calls of sampleIndexAt (in the log scales, three
 * powers) for each pixel column: eight traces and the phase did that nine times over in each frame (XTM.WBSps.ca#237).
 */
export function columnPositions(view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow): ColumnPositions {
  if (columnsWindow === traceWindow && columnsLayout === layout) return columns;
  const length = Math.floor(layout.rightEdge - traceWindow.leftEdge) + 1;
  if (columns.sampleIndex.length < length) {
    columns.sampleIndex = new Float64Array(length);
    columns.warp = new Float64Array(length);
    columns.samplesPerPixel = new Float64Array(length);
  }
  for (let columnNumber = 0; columnNumber < length; columnNumber++) {
    const column = layout.rightEdge - columnNumber;
    const [sampleIndex, warp] = sampleIndexAt(view, layout, traceWindow, column);
    columns.sampleIndex[columnNumber] = sampleIndex;
    columns.warp[columnNumber] = warp;
    // The column covers [column - 0.5, column + 0.5] on the screen.
    columns.samplesPerPixel[columnNumber] = sampleIndexAt(view, layout, traceWindow, column + 0.5)[0] - sampleIndexAt(view, layout, traceWindow, column - 0.5)[0];
  }
  columnsWindow = traceWindow;
  columnsLayout = layout;
  return columns;
}
