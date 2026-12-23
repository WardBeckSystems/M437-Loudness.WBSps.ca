/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The stroke and fill styles of each peak trace: the solid palette colours, or gradients that fade at the left
 * edge (requirement 14).
 *
 * Why: the styles change only with the fade setting. Used by: graph.ts, traces.ts (the type).
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';

/** A canvas paint: a colour or a gradient. */
type Paint = string | CanvasGradient;

/** The paints of the four peak traces and the loudness fill. Why: drawTraces takes them in one object. */
export interface TraceStyles {
  strokeA: Paint; fillA: Paint;
  strokeRight: Paint; fillRight: Paint;
  strokeSum: Paint; fillSum: Paint;
  strokeDifference: Paint; fillDifference: Paint;
  fillLufs: string;
  doFade: boolean;
}

/** What a fade gradient is made of: the colour 'r, g, b', its alpha at x1, and the fade from x0 (transparent) to x1. */
export interface FadeSettings { redGreenBlue: string; alpha: number; left: number; right: number }
/**
 * The parts of each fade gradient that fadeGradient made.
 *
 * Why: a CanvasGradient cannot be read back, and the WebGL path (gl-traces.ts) draws the same fade in alpha steps.
 */
export const fadeSettings = new WeakMap<CanvasGradient, FadeSettings>();

/** Gives a gradient from transparent (x0) to the colour colour at alpha (x1). Why: the faded traces use it. */
function fadeGrad(drawing: CanvasRenderingContext2D, left: number, right: number, redGreenBlue: string, alpha: string): CanvasGradient {
  const gradient = drawing.createLinearGradient(left, 0, right, 0);
  gradient.addColorStop(0, `rgba(${redGreenBlue}, 0)`);
  gradient.addColorStop(1, `rgba(${redGreenBlue}, ${alpha})`);
  fadeSettings.set(gradient, { redGreenBlue, alpha: Number(alpha), left, right });
  return gradient;
}

/** Gives the paints of the traces for this frame. Why: drawGraph calls it before drawTraces. */
export function computeTraceStyles(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout): TraceStyles {
  // The fade distance (requirement 14). When the fade is off or the slider is at 100 %, nothing fades.
  const doFade = view.enableFade && (view.hfFadeDistance < 100);
  const fillLufs = view.PAL.fillLufs;

  if (doFade) {
    const fadeDistancePercent = Math.max(10, Math.min(95, view.hfFadeDistance || 50));
    const fadeFraction = fadeDistancePercent / 100;
    const fadeStart = Math.round(layout.paddingLeft + layout.plotWidth * (1 - fadeFraction));
    const fadeEnd = Math.round(layout.paddingLeft + layout.plotWidth * (1 - fadeFraction * 0.5));
    return {
      strokeA: fadeGrad(drawing, fadeStart, fadeEnd, '255, 255, 255', '1'),
      fillA: fadeGrad(drawing, fadeStart, fadeEnd, '255, 255, 255', '0.08'),
      strokeRight: fadeGrad(drawing, fadeStart, fadeEnd, '239, 68, 68', '1'),
      fillRight: fadeGrad(drawing, fadeStart, fadeEnd, '239, 68, 68', '0.08'),
      strokeSum: fadeGrad(drawing, fadeStart, fadeEnd, '34, 197, 94', '1'),
      fillSum: fadeGrad(drawing, fadeStart, fadeEnd, '34, 197, 94', '0.09'),
      strokeDifference: fadeGrad(drawing, fadeStart, fadeEnd, '6, 182, 212', '1'),
      fillDifference: fadeGrad(drawing, fadeStart, fadeEnd, '6, 182, 212', '0.08'),
      fillLufs,
      doFade
    };
  }

  // 100 % or the fade is off: solid colours across the full display.
  return {
    strokeA: view.PAL.lineL, fillA: view.PAL.fillL,
    strokeRight: view.PAL.lineR, fillRight: view.PAL.fillR,
    strokeSum: view.PAL.lineSum, fillSum: view.PAL.fillSum,
    strokeDifference: view.PAL.lineDiff, fillDifference: view.PAL.fillDiff,
    fillLufs,
    doFade
  };
}
