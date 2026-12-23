/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The overlays of each frame: the cursor line and the dots at the leading edge.
 *
 * Why: they change in each frame, so they are not on the graph layer. Used by: render.ts.
 */
import { wireframeInk } from './palette-wireframe.ts';
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';

/** Draws the dashed cursor line at the pointer (requirement 5). Why: it shows which time the HUD reads. */
export function drawCursorTrace(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): void {
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight } = layout;
  if (view.showCursorTrace && view.hoverHorizontalPosition !== null && view.hoverHorizontalPosition >= paddingLeft && view.hoverHorizontalPosition <= paddingLeft + plotWidth) {
    drawing.strokeStyle = wireframeInk('rgba(56, 189, 248, 0.6)', 'rgba(255, 255, 255, 0.5)');
    drawing.lineWidth = 1 * pixelRatio;
    drawing.setLineDash([3 * pixelRatio, 3 * pixelRatio]);
    drawing.beginPath();
    drawing.moveTo(view.hoverHorizontalPosition, paddingTop);
    drawing.lineTo(view.hoverHorizontalPosition, paddingTop + plotHeight);
    drawing.stroke();
    drawing.setLineDash([]);
  }
}

/** Draws a filled circle. Why: each leading dot is one. */
function dot(drawing: CanvasRenderingContext2D, horizontal: number, vertical: number, radius: number, colour: string): void {
  drawing.fillStyle = colour;
  drawing.beginPath();
  drawing.arc(horizontal, vertical, radius, 0, Math.PI * 2);
  drawing.fill();
}

/** Draws a dot for the current value of each trace that is on, at the right edge. Why: the newest value must be easy to see. */
export function drawLeadingDots(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): void {
  const { pixelRatio, bufferLength, decibelsToVertical } = layout;
  const currentHorizontal = layout.rightEdge;
  const lastHeadIndex = (view.head - 1 + bufferLength) % bufferLength;
  const currentLeftVertical = decibelsToVertical(view.historyLeft[lastHeadIndex]);
  const currentRightVertical = decibelsToVertical(view.historyRight[lastHeadIndex]);
  const currentMomentaryVertical = decibelsToVertical(view.historyLufsMomentary[lastHeadIndex]);

  // The Channel B peak dot.
  if (view.showRightChannel) dot(drawing, currentHorizontal, currentRightVertical, 3.2 * pixelRatio, view.PAL.lineR);
  // The Channel A peak dot (white).
  if (view.showLeftChannel) dot(drawing, currentHorizontal, currentLeftVertical, 3.2 * pixelRatio, view.PAL.lineL);
  // The dot of the sum L + R (forest green).
  if (view.showSum) dot(drawing, currentHorizontal, decibelsToVertical(view.historySum[lastHeadIndex]), 3.5 * pixelRatio, view.PAL.lineSum);
  // The dot of the difference L + (−R) (cyan).
  if (view.showDifference) dot(drawing, currentHorizontal, decibelsToVertical(view.historyDifference[lastHeadIndex]), 3.5 * pixelRatio, view.PAL.lineDiff);

  // The halo and the dot of the loudness.
  if (view.showLufs) {
    dot(drawing, currentHorizontal, currentMomentaryVertical, 7 * pixelRatio, wireframeInk('rgba(244, 144, 44, 0.35)', 'rgba(255, 255, 255, 0.5)'));
    dot(drawing, currentHorizontal, currentMomentaryVertical, 4.2 * pixelRatio, view.PAL.lineLufs);
    dot(drawing, currentHorizontal, currentMomentaryVertical, 1.8 * pixelRatio, '#ffffff');
  }

  // The dot of the short-term loudness S (3 s).
  if (view.showLufsShortTerm) dot(drawing, currentHorizontal, decibelsToVertical(view.historyLufsShortTerm[lastHeadIndex]), 3.8 * pixelRatio, view.PAL.textLufsS);
  // The dot of the integrated loudness I.
  if (view.showLufsIntegrated) dot(drawing, currentHorizontal, decibelsToVertical(view.historyLufsIntegrated[lastHeadIndex]), 3.8 * pixelRatio, view.PAL.textInteg);
}
