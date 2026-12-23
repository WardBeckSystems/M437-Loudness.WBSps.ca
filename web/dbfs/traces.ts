/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The level and loudness traces, drawn from the back to the front.
 *
 * Why: the order of the traces is one decision, kept in one file. Used by: graph.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import type { TraceWindow } from './trace-window';
import type { TraceStyles } from './trace-styles';
import { drawCurve } from './draw-curve';
import { glCurve, type GlScope } from './gl-traces';

/**
 * Draws each trace that is on, from the back to the front: on the GPU (Graphics Processing Unit) when gl is given (gl-traces.ts, XTM.WBSps.ca#113),
 * else on the 2D context. Why: drawGraph calls it once for each graph frame.
 */
export function drawTraces(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, traceWindow: TraceWindow, styles: TraceStyles, mc: boolean, gl: GlScope | null = null): void {
  const curve = (history: Float32Array, stroke: string | CanvasGradient | null, fill: string | CanvasGradient | null,
                 lineWidth: number, doFill: boolean = true, fade: boolean = false, historyNormalised: Float32Array | null = null) =>
    gl ? glCurve(gl, view, layout, traceWindow, history, stroke, fill, lineWidth, doFill, historyNormalised)
       : drawCurve(view, drawing, layout, traceWindow, history, stroke, fill, lineWidth, doFill, fade, historyNormalised);

  // 0. The loudness, solid to the floor, at the back. The levels and the phase are on top of it (user, 2026-12-10:
  //    "make the phases solid and the loudness solid all the way to zero … they should stack on top of one another").
  if (view.showLufs) curve(view.historyLufsMomentary, null, view.PAL.fillLufsSolid ?? styles.fillLufs, 1, true, false);

  // 1. Channel B (the right peak, red).
  if (view.showRightChannel) {
    curve(view.historyRight, styles.strokeRight, styles.fillRight, 1.5, true, styles.doFade, view.historyNormalizedRight);
  }

  // 2. Channel A (the left peak, white).
  if (view.showLeftChannel) {
    curve(view.historyLeft, styles.strokeA, styles.fillA, 1.5, true, styles.doFade, view.historyNormalizedLeft);
  }

  // 3. The mono sum L + R (forest green).
  if (view.showSum) {
    curve(view.historySum, styles.strokeSum, styles.fillSum, 1.8, true, styles.doFade, view.historyNormalizedSum);
  }

  // 4. The difference L + (−R), the side (cyan).
  if (view.showDifference) {
    curve(view.historyDifference, styles.strokeDifference, styles.fillDifference, 1.8, true, styles.doFade, view.historyNormalizedDifference);
  }

  // 5. The momentary loudness (LUFS (Loudness Units relative to Full Scale)): an orange glow. It never fades.
  if (view.showLufs) {
    // The glow is a wide faint stroke under a narrower stroke. Do not use shadowBlur: a blurred shadow on a path as
    // wide as the scope, drawn in each frame, used a fifth of the page's CPU (Central Processing Unit) (2026-12-10 HAR (HTTP (HyperText Transfer Protocol) Archive) "`SOOOOOO` SLOW": the
    // timers were 25 … 50 s late, and the TAP's flow stopped). McCurdy: only the fill, no glow.
    if (!mc) curve(view.historyLufsMomentary, 'rgba(249, 115, 22, 0.18)', null, 12.0, false, false);
    curve(view.historyLufsMomentary, mc ? null : 'rgba(249, 115, 22, 0.45)', null, 5.0, false, false);
    // The sharp bright core (solid from edge to edge).
    curve(view.historyLufsMomentary, '#fb923c', null, 2.6, false, false);
  }

  // 6. The short-term loudness S (3 s), in the palette's textLufsS colour.
  if (view.showLufsShortTerm) {
    curve(view.historyLufsShortTerm, view.PAL.textLufsS, null, 2.0, false, false);
  }

  // 7. The integrated loudness I, in the palette's textInteg colour.
  if (view.showLufsIntegrated) {
    curve(view.historyLufsIntegrated, view.PAL.textInteg, null, 2.0, false, false);
  }
}
