/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The phase over time: a band with its own scale at the bottom of the dBFS range (−46 … −60 dBFS).
 *
 * It uses the convention of the phase LEDs on the front panel (in phase lights the 180° end):
 * in phase (r = +1) = 180° at the top, 90° in the middle, out of phase (r = −1) = 0° at the bottom.
 * Why: requirement 18 (the phase plotted across time). Used by: graph.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { type TraceWindow, sampleIndexAt } from './trace-window';
import { pyramidSample } from './pyramid';
import { cachedLayer } from './layer-cache';

/** The sum level, in dBFS, at or below which the phase shows 0°. Why: silence has no phase. */
const SILENT_DECIBELS = -58;

/** The geometry of the phase band: its top and bottom y, and the change from degrees to y. Why: each part of the plot uses it. */
export function phaseBand(layout: ScopeLayout): { top: number; bottom: number; degreesToVertical: (degrees: number) => number } {
  const top = layout.decibelsToVertical(-46), bottom = layout.decibelsToVertical(-60);   // The band at the bottom.
  return { top, bottom, degreesToVertical: (degrees: number) => bottom - (degrees / 180) * (bottom - top) };
}

/** Gives the colour of the phase trace and its scale. */
export const phaseColour = (view: DbfsView): string => view.PAL.phase ?? 'rgba(168, 85, 247, 0.85)';

/** Draws the band, the guide lines and the scale, under the trace. Why: the first part of the phase plot. */
export function drawPhaseScale(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, mc: boolean): void {
  const { pixelRatio, paddingLeft, plotWidth } = layout;
  const { top, bottom, degreesToVertical } = phaseBand(layout);
  const traceColour = phaseColour(view);
  drawing.save();
  drawing.fillStyle = traceColour; drawing.globalAlpha = mc ? 0.07 : 0.06;
  drawing.fillRect(paddingLeft, top, plotWidth, bottom - top);
  drawing.globalAlpha = 1;
  drawing.setLineDash([3 * pixelRatio, 4 * pixelRatio]);
  drawing.lineWidth = 1 * pixelRatio;
  drawing.strokeStyle = traceColour; drawing.globalAlpha = 0.4;
  for (const degrees of [0, 90, 180]) {
    const vertical = Math.round(degreesToVertical(degrees)) + 0.5;
    drawing.beginPath(); drawing.moveTo(paddingLeft, vertical); drawing.lineTo(paddingLeft + plotWidth, vertical); drawing.stroke();
  }
  drawing.globalAlpha = 1;
  drawing.setLineDash([]);
  drawing.font = `bold ${Math.round(10 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  drawing.textAlign = 'right';
  drawing.fillStyle = traceColour;
  const rightHorizontal = paddingLeft + plotWidth - 4 * pixelRatio;
  drawing.textBaseline = 'top';    drawing.fillText('180° PHASE', rightHorizontal, top + 2 * pixelRatio);
  drawing.textBaseline = 'middle'; drawing.fillText('90°', rightHorizontal, degreesToVertical(90));
  drawing.textBaseline = 'bottom'; drawing.fillText('0°', rightHorizontal, bottom - 2 * pixelRatio);
  drawing.restore();
}

/**
 * Draws the three labels of the phase scale (180° PHASE, 90°, 0°) from a cached sprite. Why: the GPU (Graphics Processing Unit) path draws the
 * band and the trace on its layer, and these on the shown canvas over it; drawn once, not three fillTexts in each frame.
 */
export function drawPhaseLabels(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): void {
  const { pixelRatio, paddingLeft, plotWidth } = layout;
  const { top, bottom, degreesToVertical } = phaseBand(layout);
  const rightHorizontal = paddingLeft + plotWidth - 4 * pixelRatio;
  // The sprite covers the right end of the band: the widest label and the band's height.
  const left = Math.floor(rightHorizontal - 90 * pixelRatio), areaTop = Math.floor(top), width = Math.ceil(rightHorizontal - left + 2), height = Math.ceil(bottom - areaTop + 2);
  const colour = phaseColour(view);
  const canvas = cachedLayer(view, 'phase-labels', `${pixelRatio}|${paddingLeft}|${plotWidth}|${top}|${bottom}|${colour}`, width, height, (canvas) => {
    canvas.translate(-left, -areaTop);
    canvas.font = `bold ${Math.round(10 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
    canvas.textAlign = 'right';
    canvas.fillStyle = colour;
    canvas.textBaseline = 'top';
    canvas.fillText('180° PHASE', rightHorizontal, top + 2 * pixelRatio);
    canvas.textBaseline = 'middle'; canvas.fillText('90°', rightHorizontal, degreesToVertical(90));
    canvas.textBaseline = 'bottom'; canvas.fillText('0°', rightHorizontal, bottom - 2 * pixelRatio);
  });
  if (canvas) drawing.drawImage(canvas, left, areaTop);
}

/** Draws the 90° and 0° labels again, on top of the fill. Why: the last part of the phase plot. */
export function drawPhaseLabelsOver(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): void {
  const { pixelRatio, paddingLeft, plotWidth } = layout;
  const { bottom, degreesToVertical } = phaseBand(layout);
  const rightHorizontal = paddingLeft + plotWidth - 4 * pixelRatio;
  drawing.save();
  drawing.font = `bold ${Math.round(10 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  drawing.textAlign = 'right';
  drawing.fillStyle = phaseColour(view);
  drawing.textBaseline = 'middle'; drawing.fillText('90°', rightHorizontal, degreesToVertical(90));
  drawing.textBaseline = 'bottom'; drawing.fillText('0°', rightHorizontal, bottom - 2 * pixelRatio);
  drawing.restore();
}

/**
 * Samples the phase trace: one y for each pixel column from rightEdge (c = 0) to leftEdge, written into out (grown when short).
 * It is smoothed like the level traces when the history is squeezed.
 *
 * Why: the 2D path and the WebGL path (gl-traces.ts) draw the same points.
 */
export function samplePhase(view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, out: Float32Array): Float32Array {
  const { paddingLeft, plotWidth, rightEdge, bufferLength } = layout;
  const { leftEdge, targetSamples, startIndex } = traceWindow;
  const { degreesToVertical } = phaseBand(layout);
  const columnCount = rightEdge - leftEdge;
  if (out.length < columnCount + 1) out = new Float32Array(columnCount + 1);
  const indexAt = (horizontal: number): number => sampleIndexAt(view, layout, traceWindow, horizontal)[0];
  const absoluteBase = view.absoluteCount - targetSamples;
  const usePyramid = view.pyramid.has(view.historyPhase) && view.pyramidFor === view.historyLeft;
  for (let canvas = 0; canvas <= columnCount; canvas++) {
    const column = rightEdge - canvas;
    const sampleIndex = indexAt(column);
    const samplesPerPixel = indexAt(column + 0.5) - indexAt(column - 0.5);
    let reading: number;
    if (usePyramid && samplesPerPixel > 1.5) {
      const position = 1 - Math.max(0, Math.min(1, (column - paddingLeft) / plotWidth));
      reading = pyramidSample(view, view.historyPhase, absoluteBase + sampleIndex, samplesPerPixel, position, true);
    } else {
      const lowerIndex = Math.floor(sampleIndex), upperIndex = Math.min(targetSamples - 1, lowerIndex + 1), remainder = sampleIndex - lowerIndex;
      reading = view.historyPhase[(startIndex + lowerIndex) % bufferLength]! * (1 - remainder) + view.historyPhase[(startIndex + upperIndex) % bufferLength]! * remainder;
    }
    // Silence has no phase: it shows 0°. Thus the solid fill shows only where there is sound.
    const level = view.historySum[(startIndex + Math.floor(sampleIndex)) % bufferLength]!;
    const degrees = level <= SILENT_DECIBELS ? 0 : 180 - Math.acos(Math.max(-1, Math.min(1, reading))) * 180 / Math.PI;
    out[canvas] = degreesToVertical(degrees);
  }
  return out;
}

/** The vertical positions of the 2D path, kept between frames. Why: no new array in each frame. */
let verticals: Float32Array = new Float32Array(2048);

/** Draws the phase band, its scale and the phase trace with a solid fill, on a 2D context. Why: drawGraph calls it when plotPhase is on (the 2D path). */
export function drawPhasePlot(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, traceWindow: TraceWindow, mc: boolean): void {
  const { pixelRatio, rightEdge } = layout;
  const { leftEdge } = traceWindow;
  const { bottom } = phaseBand(layout);
  const traceColour = phaseColour(view);
  drawPhaseScale(view, drawing, layout, mc);

  verticals = samplePhase(view, layout, traceWindow, verticals);
  drawing.beginPath();
  const columnCount = rightEdge - leftEdge;
  for (let canvas = 0; canvas <= columnCount; canvas++) {
    if (canvas === 0) drawing.moveTo(rightEdge, verticals[0]!); else drawing.lineTo(rightEdge - canvas, verticals[canvas]!);
  }
  drawing.strokeStyle = traceColour;
  drawing.lineWidth = 1.4 * pixelRatio;
  drawing.stroke();
  // Solid from 0° up to the trace, on top of the loudness (stacked, 2026-12-10).
  drawing.lineTo(leftEdge, bottom);
  drawing.lineTo(rightEdge, bottom);
  drawing.closePath();
  drawing.fillStyle = view.PAL.fillPhaseSolid ?? traceColour;
  drawing.fill();
  // The scale on top of the fill.
  drawPhaseLabelsOver(view, drawing, layout);
}
