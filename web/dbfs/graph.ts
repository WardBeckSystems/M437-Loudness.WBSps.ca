/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The off-screen graph layer: the background, the time axis, the traces, the phase and the grid.
 *
 * Why: render.ts draws the live overlays on top of it. Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { applyThemePalette } from './palette';
import { activeGridDbs } from './grid-levels';
import { drawTimeAxis } from './time-axis';
import { computeTraceWindow } from './trace-window';
import { computeTraceStyles } from './trace-styles';
import { drawTraces } from './traces';
import { drawPhasePlot, drawPhaseLabels } from './phase-plot';
import { glScope, glBegin, glShow, glUnder, glPhase } from './gl-traces';
import { drawLoudnessZone, drawReferenceLines } from './reference-lines';

/**
 * Draws the graph layer and gives the context it drew on: the shown canvas itself on the GPU path when `direct` (no
 * text to draw in this frame), else the off-screen graph canvas, which renderFrame copies to the shown canvas. Gives
 * null when there is no graph context, and then render stops. Why: renderFrame calls it for each frame.
 */
export function drawGraph(v: DbfsView, L: ScopeLayout, direct: boolean): CanvasRenderingContext2D | null {
  if (!v.graphContext) return null;
  v.graphDirty = false;

  // The palette follows the page's theme (McCurdy = cream paper).
  const mc = applyThemePalette(v);

  const grid = activeGridDbs(v);

  // The span of the time scale.
  const capSec = v.getActiveSpanSeconds();
  const beta = v.beta || (v.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenom = v.logBetaDenominator || Math.log(1 + beta);

  // The range of samples that shows.
  const win = computeTraceWindow(v, L, capSec, beta, logBetaDenom);
  const phase = !!win && v.plotPhase && win.minX < L.maxX;

  // On the GPU when it can (XTM.WBSps.ca#113): three layers stacked in the page (gl-traces.ts): under, the background
  // and the time axis (drawn again only on a change); the WebGL layer, the traces and the phase plot; and this graph
  // layer on top, the phase labels, the zone, the grid and the overlays. The same order as the 2D path below.
  // This top layer is drawn straight on the shown canvas: it holds only bitmaps (cached sprites), lines and fills, so
  // no font set or text draw makes the page calculate its styles (XTM.WBSps.ca#98), and no whole frame is copied
  // (that copy was most of the main-thread time left, #113). A frame with text (a hover badge, the zoom badge) is
  // drawn on the off-screen graph canvas and copied, as before.
  const gs = glScope(v);
  let ctx = v.graphContext;
  if (gs && glBegin(gs, L)) {
    if (direct && v.context) ctx = v.context;
    ctx.clearRect(0, 0, L.W, L.H);
    glShow(gs, true);
    glUnder(gs, v, L, capSec, beta, logBetaDenom);
    if (win) drawTraces(v, ctx, L, win, computeTraceStyles(v, ctx, L), mc, gs);
    if (phase) { glPhase(gs, v, L, win!, mc); drawPhaseLabels(v, ctx, L); }
  } else {
    glShow(gs, false);
    ctx.clearRect(0, 0, L.W, L.H);
    // The background is translucent, so the module's plate shows (user, 2026-12-06: "this graph bg should be translucent").
    // McCurdy paper is solid: the wood behind it made the traces hard to read (user, 2026-12-10: "the visibility is weird").
    ctx.globalAlpha = document.body.classList.contains('theme-mccurdy') ? 1 : 0.55;
    ctx.fillStyle = v.PAL.bg;
    ctx.fillRect(0, 0, L.W, L.H);
    ctx.globalAlpha = 1;
    drawTimeAxis(v, ctx, L, capSec, beta, logBetaDenom);
    if (win) {
      drawTraces(v, ctx, L, win, computeTraceStyles(v, ctx, L), mc);
      if (phase) drawPhasePlot(v, ctx, L, win, mc);
    }
  }

  drawLoudnessZone(ctx, L, mc);
  drawReferenceLines(v, ctx, L, grid, mc);
  return ctx;
}
