/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The render of one frame: push the live sample, draw the graph and the live overlays (on the GPU (Graphics Processing Unit) path straight on
 * the shown canvas, else off screen and then copied), then write the HUD.
 *
 * Why: one function sets the order of the drawing steps. Used by: dbfs-view.ts (render).
 */
import type { DbfsView } from '../dbfs-view';
import type { XtmModel } from '../../../src/models/xtm-model';
import type { MeterFrameTelemetry } from '../../../src/types/telemetry';
import { extractLiveLevels, trackSignal } from './live-levels';
import { computeLayout } from './layout';
import { drawGraph } from './graph';
import { drawZoomOverlay } from './zoom-overlay';
import { drawCursorTrace, drawLeadingDots } from './leading-edge';
import { drawMinuteMarkers } from './minute-markers';
import { drawNtpDots } from './ntp-dots';
import { drawWatermarkMarks } from './watermark-marks';
import { drawCaptionMarks } from './caption-marks';
import { drawProgrammeMarks } from './programme-marks';
import { drawMosMarks } from './mos-marks';
import { updateHudReadout, drawSignalLossWarning } from './hud-readout';
import { drawSampleScope } from './sample-scope';
import { alignVuZero } from './vu-align';
import { framesPaused, isShown } from '../../../src/modules/visible-loop';

/**
 * Renders one frame of the scope.
 *
 * Why: the XTM (Ward-Beck XTM console)'s meter loop calls DbfsView.render once for each frame. Off screen, it only records the history.
 */
export function renderFrame(view: DbfsView, _model: XtmModel, levels: MeterFrameTelemetry): void {
  if (!view.context || !view.width || !view.height) return;

  // Get the live levels.
  const live = extractLiveLevels(levels);

  // Record if a signal is present, for the warning after 10 s without a signal.
  const now = performance.now();
  trackSignal(view, levels, live, now);

  view.push(live.liveLeft, live.liveRight, live.liveLufsMomentary, live.liveLufsShortTerm, live.livePhase, live.liveSum, live.liveDifference, live.liveLufsIntegrated);
  // The history stays, so the scope shows the past when it shows again. Off screen, nothing is drawn; nor while the
  // screen is dark (DARK, XTM issue 448: the frame loops are paused, the history goes on).
  if (!view.canvas || !isShown(view.canvas) || framesPaused()) return;

  const width = view.width;
  const height = view.height;
  if (!view.graphCanvas || view.graphCanvas.width !== width || view.graphCanvas.height !== height) {
    if (!view.graphCanvas) view.graphCanvas = document.createElement('canvas');
    view.graphCanvas.width = width;
    view.graphCanvas.height = height;
    view.graphContext = view.graphCanvas.getContext('2d', { alpha: true });
    view.graphDirty = true;
  }

  if (view.isHoveringLime !== view._lastHoveringLime) {
    view.graphDirty = true;
    view._lastHoveringLime = view.isHoveringLime;
  }

  // The graph and the leading dots update in each frame. This stops flicker.
  view.renderFrameCount = (view.renderFrameCount || 0) + 1;
  const shouldUpdateGraph = true;

  const layout = computeLayout(view);
  alignVuZero(view, layout);

  // SAMPLES: the scope shows the audio samples, not the level history.
  if (view.timeMode === 'samples') {
    drawSampleScope(view, layout);
    updateHudReadout(view, live, layout.bufferLength);
    return;
  }

  // A frame with text to draw (the zoom badge, the scroll hint, an NTP (Network Time Protocol) badge) goes through the off-screen canvas.
  const text = !!view.isHoveringLime || !!view.hoveredNtpReceipt || (!!view.zoomFeedbackTime && now - view.zoomFeedbackTime < 1900);
  const drawing = shouldUpdateGraph ? drawGraph(view, layout, !text) : null;
  if (!drawing || !view.context || !view.graphCanvas) return;

  // Draw the live overlays where the graph was drawn. Off the GPU path (and in a frame with text) that is the
  // off-screen graph canvas, and one finished frame is copied to the shown canvas.
  // Why: the off-screen canvas is not in the page. A font set or a text draw on the shown canvas made the page
  // calculate its styles first, in each frame (XTM.WBSps.ca#98: 1.2 s self time in drawSignalLossWarning,
  // then 2.5 s in drawMinuteMarkers). On the GPU path the overlays draw no text (their labels are cached bitmaps), so
  // they go straight on the shown canvas: no copy of the whole frame (XTM.WBSps.ca#113). The graph is drawn again in
  // each frame, so the overlays do not stay on it.
  // Start the overlays from the default state, and keep their state off the next graph.
  drawing.save();
  drawing.setTransform(1, 0, 0, 1, 0, 0);
  drawing.globalAlpha = 1;
  drawing.globalCompositeOperation = 'source-over';
  drawing.setLineDash([]);
  // No shadow to reset: only the cached layers' builders blur (layer-cache.ts, XTM.WBSps.ca#113).
  drawMinuteMarkers(view, drawing, layout, Date.now());
  drawZoomOverlay(view, drawing, layout);
  drawCursorTrace(view, drawing, layout);
  drawLeadingDots(view, drawing, layout);
  drawNtpDots(view, drawing, layout, Date.now());
  drawProgrammeMarks(view, drawing, layout, Date.now());
  drawCaptionMarks(view, drawing, layout, Date.now());
  drawWatermarkMarks(view, drawing, layout, Date.now());
  drawMosMarks(view, drawing, layout, Date.now());
  drawSignalLossWarning(view, drawing, layout, now);
  drawing.restore();

  if (drawing !== view.context) {
    view.context.clearRect(0, 0, view.canvas?.width ?? 0, view.canvas?.height ?? 0);
    view.context.drawImage(view.graphCanvas, 0, 0);
  }

  // The canvas has no colour legend: the user asked to remove it. The hover HUD shows the colours.
  // The DOM (Document Object Model) writes come after all canvas drawing, so that no canvas call waits for a style recalc (XTM.WBSps.ca#98).
  updateHudReadout(view, live, layout.bufferLength);
}
