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
 * Draws each trace that is on, from the back to the front: on the GPU when gl is given (gl-traces.ts, XTM.WBSps.ca#113),
 * else on the 2D context. Why: drawGraph calls it once for each graph frame.
 */
export function drawTraces(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, win: TraceWindow, s: TraceStyles, mc: boolean, gl: GlScope | null = null): void {
  const curve = (hist: Float32Array, stroke: string | CanvasGradient | null, fill: string | CanvasGradient | null,
                 lineW: number, doFill: boolean = true, fade: boolean = false, histNorm: Float32Array | null = null) =>
    gl ? glCurve(gl, v, L, win, hist, stroke, fill, lineW, doFill, histNorm)
       : drawCurve(v, ctx, L, win, hist, stroke, fill, lineW, doFill, fade, histNorm);

  // 0. The loudness, solid to the floor, at the back. The levels and the phase are on top of it (user, 2026-12-10:
  //    "make the phases solid and the loudness solid all the way to zero … they should stack on top of one another").
  if (v.showLufs) curve(v.historyLufsMomentary, null, v.PAL.fillLufsSolid ?? s.fillLufs, 1, true, false);

  // 1. Channel B (the right peak, red).
  if (v.showChB) {
    curve(v.historyRight, s.strokeB, s.fillB, 1.5, true, s.doFade, v.historyNormalizedRight);
  }

  // 2. Channel A (the left peak, white).
  if (v.showChA) {
    curve(v.historyLeft, s.strokeA, s.fillA, 1.5, true, s.doFade, v.historyNormalizedLeft);
  }

  // 3. The mono sum L + R (forest green).
  if (v.showSum) {
    curve(v.historySum, s.strokeSum, s.fillSum, 1.8, true, s.doFade, v.historyNormalizedSum);
  }

  // 4. The difference L + (−R), the side (cyan).
  if (v.showDiff) {
    curve(v.historyDifference, s.strokeDiff, s.fillDiff, 1.8, true, s.doFade, v.historyNormalizedDifference);
  }

  // 5. The momentary loudness (LUFS): an orange glow. It never fades.
  if (v.showLufs) {
    // The glow is a wide faint stroke under a narrower stroke. Do not use shadowBlur: a blurred shadow on a path as
    // wide as the scope, drawn in each frame, used a fifth of the page's CPU (2026-12-10 HAR "SOOOOOO SLOW": the
    // timers were 25 … 50 s late, and the TAP's flow stopped). McCurdy: only the fill, no glow.
    if (!mc) curve(v.historyLufsMomentary, 'rgba(249, 115, 22, 0.18)', null, 12.0, false, false);
    curve(v.historyLufsMomentary, mc ? null : 'rgba(249, 115, 22, 0.45)', null, 5.0, false, false);
    // The sharp bright core (solid from edge to edge).
    curve(v.historyLufsMomentary, '#fb923c', null, 2.6, false, false);
  }

  // 6. The short-term loudness S (3 s), in the palette's textLufsS colour.
  if (v.showLufsS) {
    curve(v.historyLufsShortTerm, v.PAL.textLufsS, null, 2.0, false, false);
  }

  // 7. The integrated loudness I, in the palette's textInteg colour.
  if (v.showLufsI) {
    curve(v.historyLufsIntegrated, v.PAL.textInteg, null, 2.0, false, false);
  }
}
