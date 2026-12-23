/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The badge and the hint of the scroll zoom on the lime line. They float on top of the graph.
 *
 * Why: the user must see the new capture length after a scroll. Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';

/** Draws a box with centred text. Why: the zoom badge and the hint use the same shape. */
function drawBadge(drawing: CanvasRenderingContext2D, text: string, badgeHorizontal: number, badgeVertical: number, badgeWidth: number, badgeHeight: number,
                   fill: string, stroke: string, lineWidth: number, textColour: string): void {
  drawing.fillStyle = fill;
  drawing.strokeStyle = stroke;
  drawing.lineWidth = lineWidth;
  drawing.beginPath();
  drawing.rect(badgeHorizontal, badgeVertical, badgeWidth, badgeHeight);
  drawing.fill();
  drawing.stroke();
  drawing.fillStyle = textColour;
  drawing.textAlign = 'center';
  drawing.textBaseline = 'middle';
  drawing.fillText(text, badgeHorizontal + badgeWidth / 2, badgeVertical + badgeHeight / 2);
}

/** Draws the zoom badge for 1.9 s after a zoom, or the scroll hint while the pointer is on the lime line. Why: renderFrame draws it for each frame. */
export function drawZoomOverlay(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): void {
  const { pixelRatio, paddingLeft, plotWidth, limeVertical } = layout;
  if (view.zoomFeedbackTime && (performance.now() - view.zoomFeedbackTime < 1900)) {
    const elapsed = performance.now() - view.zoomFeedbackTime;
    const alpha = Math.max(0, Math.min(1, 1 - (elapsed - 1100) / 800));
    drawing.save();
    drawing.globalAlpha = alpha;
    const badgeText = view.zoomFeedbackText || `ZOOM: ${view.formatDuration(view.captureLength)}`;
    drawing.font = `bold ${Math.round(11 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
    const textWidth = drawing.measureText(badgeText).width;
    const badgeWidth = textWidth + 20 * pixelRatio;
    const badgeHeight = 22 * pixelRatio;
    const badgeHorizontal = Math.round(paddingLeft + (plotWidth - badgeWidth) / 2);
    const badgeVertical = Math.round(limeVertical - badgeHeight / 2);
    drawBadge(drawing, badgeText, badgeHorizontal, badgeVertical, badgeWidth, badgeHeight, 'rgba(11, 15, 23, 0.94)', '#22c55e', 1.5 * pixelRatio, '#4ade80');
    drawing.restore();
  } else if (view.isHoveringLime) {
    drawing.save();
    const hintText = `↕ SCROLL TO ZOOM TIME (${view.formatDuration(view.captureLength)})`;
    drawing.font = `bold ${Math.round(9.5 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
    const textWidth = drawing.measureText(hintText).width;
    const badgeWidth = textWidth + 16 * pixelRatio;
    const badgeHeight = 18 * pixelRatio;
    const badgeHorizontal = Math.round(paddingLeft + plotWidth - badgeWidth - 10 * pixelRatio);
    const badgeVertical = Math.round(limeVertical - badgeHeight / 2);
    drawBadge(drawing, hintText, badgeHorizontal, badgeVertical, badgeWidth, badgeHeight, 'rgba(11, 15, 23, 0.88)', 'rgba(34, 197, 94, 0.6)', 1 * pixelRatio, '#86efac');
    drawing.restore();
  }
}
