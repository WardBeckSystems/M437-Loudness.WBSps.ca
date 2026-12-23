/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The overlays of each frame: the cursor line and the dots at the leading edge.
 *
 * Why: they change in each frame, so they are not on the graph layer. Used by: render.ts.
 */
import { wireframeInk } from './palette-wireframe';
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';

/** Draws the dashed cursor line at the pointer (requirement 5). Why: it shows which time the HUD reads. */
export function drawCursorTrace(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout): void {
  const { dpr, padL, padT, plotW, plotH } = L;
  if (v.showCursorTrace && v.hoverHorizontalPosition !== null && v.hoverHorizontalPosition >= padL && v.hoverHorizontalPosition <= padL + plotW) {
    ctx.strokeStyle = wireframeInk('rgba(56, 189, 248, 0.6)', 'rgba(255, 255, 255, 0.5)');
    ctx.lineWidth = 1 * dpr;
    ctx.setLineDash([3 * dpr, 3 * dpr]);
    ctx.beginPath();
    ctx.moveTo(v.hoverHorizontalPosition, padT);
    ctx.lineTo(v.hoverHorizontalPosition, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Draws a filled circle. Why: each leading dot is one. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Draws a dot for the current value of each trace that is on, at the right edge. Why: the newest value must be easy to see. */
export function drawLeadingDots(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout): void {
  const { dpr, bufLen, dbToY } = L;
  const curX = L.maxX;
  const lastHeadIdx = (v.head - 1 + bufLen) % bufLen;
  const curYL = dbToY(v.historyLeft[lastHeadIdx]);
  const curYR = dbToY(v.historyRight[lastHeadIdx]);
  const curYM = dbToY(v.historyLufsMomentary[lastHeadIdx]);

  // The Ch B peak dot.
  if (v.showChB) dot(ctx, curX, curYR, 3.2 * dpr, v.PAL.lineR);
  // The Ch A peak dot (white).
  if (v.showChA) dot(ctx, curX, curYL, 3.2 * dpr, v.PAL.lineL);
  // The dot of the sum L + R (forest green).
  if (v.showSum) dot(ctx, curX, dbToY(v.historySum[lastHeadIdx]), 3.5 * dpr, v.PAL.lineSum);
  // The dot of the difference L + (−R) (cyan).
  if (v.showDiff) dot(ctx, curX, dbToY(v.historyDifference[lastHeadIdx]), 3.5 * dpr, v.PAL.lineDiff);

  // The halo and the dot of the loudness.
  if (v.showLufs) {
    dot(ctx, curX, curYM, 7 * dpr, wireframeInk('rgba(244, 144, 44, 0.35)', 'rgba(255, 255, 255, 0.5)'));
    dot(ctx, curX, curYM, 4.2 * dpr, v.PAL.lineLufs);
    dot(ctx, curX, curYM, 1.8 * dpr, '#ffffff');
  }

  // The dot of the short-term loudness S (3 s).
  if (v.showLufsS) dot(ctx, curX, dbToY(v.historyLufsShortTerm[lastHeadIdx]), 3.8 * dpr, v.PAL.textLufsS);
  // The dot of the integrated loudness I.
  if (v.showLufsI) dot(ctx, curX, dbToY(v.historyLufsIntegrated[lastHeadIdx]), 3.8 * dpr, v.PAL.textInteg);
}
