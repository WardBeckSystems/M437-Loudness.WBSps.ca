/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The scope's traces on the GPU (Graphics Processing Unit): each trace's line and fill as triangles in a GlBatch (WebGL2), on a canvas of its
 * own stacked in the page between an "under" canvas (the background and the time axis) and the shown canvas (the
 * phase labels, the loudness zone, the reference lines and the live overlays).
 *
 * Why: XTM.WBSps.ca#113 (GPU audit 3.3): the scope used 40-60 milliseconds of the main thread in each second in every view (the
 * quad layout keeps it on screen); each trace was a 2D path of one point for each pixel column, recorded on the main
 * thread and drawn again by the GPU process. Here the points are sampled as before (sampleCurve, samplePhase) and
 * sent in one buffer for each paint. The layers are stacked in the page and not copied into the 2D graph canvas: a
 * drawImage of the WebGL canvas cost as much main-thread time as the 2D paths it replaced (perf-launch --gpu
 * --live-read: render + graph self time 140-174 milliseconds without it, 297-311 milliseconds with it). Used by: graph.ts, traces.ts.
 *
 * The 2D path stays: `GlBatch.on` gives null without WebGL2 on a GPU (software WebGL is slower than the 2D canvas),
 * and a frame while the context is lost is drawn in 2D (the stacked layers are hidden). Each paint is one GlBatch
 * batch, so a pixel that two segments of one line cover is painted one time, as a 2D stroke paints it. A fade gradient
 * (requirement 14) is drawn in FADE_STEPS alpha steps.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import type { TraceWindow } from './trace-window';
import { fadeSettings } from './trace-styles';
import { sampleCurve } from './draw-curve';
import { samplePhase, phaseBand, phaseColour } from './phase-plot';
import { drawTimeAxis, timeAxisKey } from './time-axis';
import { GlBatch, Triangles } from '../../../src/views/xtm/lib/gl-batch';

/** The alpha steps of a fade gradient. Why: 16 steps of a faint fill or line show no bands. */
const FADE_STEPS = 16;

/** The GPU state of one scope: its WebGL canvas and renderer, and the sampled vertical positions of this frame. */
export interface GlScope {
  gl: GlBatch;
  /** The under layer in the page (the background and the time axis), and its off-screen copy where it is drawn. */
  under: HTMLCanvasElement;
  underBuffer: HTMLCanvasElement;
  /** The key the under layer was drawn for. Why: it is drawn again only when it changes (a time label: once a second). */
  underKey: string;
  /** True while the stacked layers show (the GPU path). */
  shown: boolean;
  /** The vertical positions of each history sampled in this frame (the loudness is drawn four times from one sampling). */
  verticals: Map<Float32Array, Float32Array>;
  /** The histories sampled in this frame. Why: begin() empties it, the buffers in vertical positions stay. */
  fresh: Set<Float32Array>;
}

/** The GPU state of each scope, or null when it has none (decided once: a canvas keeps its first kind of context). */
const scopes = new WeakMap<DbfsView, GlScope | null>();
/** The triangle lists, kept between frames: one for a solid paint, FADE_STEPS for a faded one. */
const solid = new Triangles();
const steps = Array.from({ length: FADE_STEPS }, () => new Triangles());
/** The vertical positions of the phase trace. */
let phaseVerticals: Float32Array = new Float32Array(2048);

/** Makes a canvas that lies exactly under the shown canvas (the same CSS (Cascading Style Sheets) box), hidden until the GPU path draws. */
function layerCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/**
 * Gives the GPU state of the scope, or null for the 2D path. The first call makes the two stacked canvases and puts
 * them before the shown canvas (which is position: relative, so it paints on top of them).
 *
 * Why: the shown canvas and its graph canvas keep their 2D contexts (text, the overlays). It marks the shown canvas
 * with data-gl="webgl2" or "2d" (once), so a test can tell the path.
 */
export function glScope(view: DbfsView): GlScope | null {
  let scope = scopes.get(view);
  if (scope === undefined) {
    scope = null;
    const shownCanvas = view.canvas, parent = shownCanvas?.parentElement;
    if (shownCanvas && parent) {
      // The context is made in the background (asynchronous): asked at once, a new context blocked the main thread approximately
      // 200 milliseconds at launch (perf-launch --gpu). The scope draws in 2D for the first 0.6 s.
      const canvas = layerCanvas();
      const gl = GlBatch.on(canvas, { asynchronous: true });
      if (gl) {
        const under = layerCanvas();
        parent.insertBefore(under, shownCanvas);
        parent.insertBefore(canvas, shownCanvas);
        shownCanvas.style.position = 'relative';
        scope = { gl, under, underBuffer: document.createElement('canvas'), underKey: '', shown: false, verticals: new Map(), fresh: new Set() };
      }
      shownCanvas.dataset.gl = scope ? 'webgl2' : '2d';
    }
    scopes.set(view, scope);
  }
  return scope;
}

/** Shows or hides the stacked layers (a DOM (Document Object Model) write only on a change). Why: the 2D path draws the whole graph itself. */
export function glShow(scope: GlScope | null, on: boolean): void {
  if (!scope || scope.shown === on) return;
  scope.shown = on;
  scope.under.hidden = !on;
  scope.gl.canvas.hidden = !on;
}

/**
 * Starts the GPU layer of W × H device pixels (cleared to transparent). Gives false when it cannot draw (the context is
 * lost): the caller then draws in 2D.
 */
export function glBegin(scope: GlScope, layout: ScopeLayout): boolean {
  scope.fresh.clear();
  return scope.gl.begin(layout.width, layout.height);
}

/**
 * Draws the under layer when its key changed: the translucent background and the time axis, drawn on the off-screen
 * copy and then copied once into the page.
 *
 * Why: a font set or a text draw on a canvas in the page makes the page calculate its styles first (XTM.WBSps.ca#98).
 */
export function glUnder(scope: GlScope, view: DbfsView, layout: ScopeLayout, spanSeconds: number, beta: number, logBetaDenominator: number): void {
  const mcPaper = document.body.classList.contains('theme-mccurdy');
  const key = [layout.width, layout.height, layout.pixelRatio, layout.paddingLeft, layout.paddingTop, layout.plotWidth, layout.plotHeight, view.PAL.bg, view.PAL.textMuted, view.PAL.gridTime, mcPaper ? 1 : 0,
    timeAxisKey(view, spanSeconds, beta, logBetaDenominator)].join('|');
  if (key === scope.underKey) return;
  scope.underKey = key;
  const buffer = scope.underBuffer;
  if (buffer.width !== layout.width || buffer.height !== layout.height) { buffer.width = layout.width; buffer.height = layout.height; }
  const bufferDrawing = buffer.getContext('2d', { alpha: true });
  if (!bufferDrawing) return;
  bufferDrawing.clearRect(0, 0, layout.width, layout.height);
  // The same as drawGraph's 2D background: translucent, McCurdy paper solid.
  bufferDrawing.globalAlpha = mcPaper ? 1 : 0.55;
  bufferDrawing.fillStyle = view.PAL.bg;
  bufferDrawing.fillRect(0, 0, layout.width, layout.height);
  bufferDrawing.globalAlpha = 1;
  drawTimeAxis(view, bufferDrawing, layout, spanSeconds, beta, logBetaDenominator);
  const under = scope.under;
  if (under.width !== layout.width || under.height !== layout.height) { under.width = layout.width; under.height = layout.height; }
  const underDrawing = under.getContext('2d', { alpha: true });
  if (!underDrawing) return;
  underDrawing.clearRect(0, 0, layout.width, layout.height);
  underDrawing.drawImage(buffer, 0, 0);
}

/** Gives the vertical positions of a history in this frame, sampled one time. */
function verticalsOf(scope: GlScope, view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, history: Float32Array, historyNormalised: Float32Array | null): Float32Array {
  let verticals = scope.verticals.get(history);
  if (!verticals || !scope.fresh.has(history)) {
    verticals = sampleCurve(view, layout, traceWindow, history, historyNormalised, verticals ?? new Float32Array(2048));
    scope.verticals.set(history, verticals);
    scope.fresh.add(history);
  }
  return verticals;
}

/**
 * Adds the line segment of column c (from x to x - 1) to t. The segment is longer by half the width at each joint,
 * so that the corners close as a 2D stroke's joins do; the two ends of the trace stay butt ends.
 */
function segment(triangles: Triangles, horizontal: number, fromVertical: number, toVertical: number, width: number, first: boolean, last: boolean): void {
  const rise = toVertical - fromVertical, length = Math.hypot(1, rise);
  const ex = (-1 / length) * width / 2, offsetVertical = (rise / length) * width / 2;
  const ax = first ? horizontal : horizontal - ex, ay = first ? fromVertical : fromVertical - offsetVertical;
  const bx = last ? horizontal - 1 : horizontal - 1 + ex, by = last ? toVertical : toVertical + offsetVertical;
  triangles.line(ax, ay, bx, by, width);
}

/**
 * Paints a line (w > 0) or a fill to floorVertical (w = 0) through the vertical positions, in a CSS colour or a fade gradient.
 *
 * Why: one function for each kind of paint; a gradient splits the columns into alpha steps.
 */
function paint(batch: GlBatch, verticals: Float32Array, rightEdge: number, columnCount: number, paint: string | CanvasGradient, width: number, floorVertical: number): void {
  const fade = typeof paint === 'string' ? null : fadeSettings.get(paint);
  if (typeof paint !== 'string' && !fade) return; // A gradient that fadeGradient did not make: nothing to draw it with.
  if (fade) for (const batch of steps) batch.clear(); else solid.clear();
  const span = fade ? Math.max(1e-6, fade.right - fade.left) : 1;
  for (let canvas = 0; canvas < columnCount; canvas++) {
    const horizontal = rightEdge - canvas;
    let batch = solid;
    if (fade) {
      // The gradient: transparent left of x0, full right of x1 (its end colours pad out), linear between.
      const fadeFraction = (horizontal - 0.5 - fade.left) / span;
      const fadeStep = Math.round(Math.max(0, Math.min(1, fadeFraction)) * (FADE_STEPS - 1));
      if (fadeStep === 0) continue;
      batch = steps[fadeStep]!;
    }
    const fromVertical = verticals[canvas]!, toVertical = verticals[canvas + 1]!;
    if (width > 0) segment(batch, horizontal, fromVertical, toVertical, width, canvas === 0, canvas === columnCount - 1);
    else batch.quad(horizontal, fromVertical, horizontal - 1, toVertical, horizontal - 1, floorVertical, horizontal, floorVertical);
  }
  if (!fade) { batch.fill(solid, paint as string); return; }
  const colour = `rgb(${fade.redGreenBlue})`;
  for (let fadeStep = 1; fadeStep < FADE_STEPS; fadeStep++) batch.fill(steps[fadeStep]!, colour, fade.alpha * fadeStep / (FADE_STEPS - 1));
}

/**
 * Draws one history trace on the GPU: the line, then the fill to the floor, as drawCurve does on a 2D context.
 *
 * Why: traces.ts gives the same arguments to this or to drawCurve.
 */
export function glCurve(
  scope: GlScope, view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, history: Float32Array,
  stroke: string | CanvasGradient | null, fill: string | CanvasGradient | null, lineWidth: number, doFill: boolean, historyNormalised: Float32Array | null
): void {
  const { rightEdge } = layout;
  if (traceWindow.leftEdge >= rightEdge) return;
  const columnCount = rightEdge - traceWindow.leftEdge;
  const verticals = verticalsOf(scope, view, layout, traceWindow, history, historyNormalised);
  if (stroke) paint(scope.gl, verticals, rightEdge, columnCount, stroke, lineWidth * layout.pixelRatio, 0);
  if (doFill && fill) paint(scope.gl, verticals, rightEdge, columnCount, fill, 0, layout.paddingTop + layout.plotHeight);
}

/**
 * Draws the phase plot on the GPU: the band, its dashed guide lines, the trace's line and its solid fill from 0° up.
 * Its labels are drawn on the shown canvas (drawPhaseLabels).
 *
 * Why: the GPU form of drawPhasePlot, in its order.
 */
export function glPhase(scope: GlScope, view: DbfsView, layout: ScopeLayout, traceWindow: TraceWindow, mc: boolean): void {
  const { rightEdge, pixelRatio, paddingLeft, plotWidth } = layout;
  if (traceWindow.leftEdge >= rightEdge) return;
  const columnCount = rightEdge - traceWindow.leftEdge;
  const colour = phaseColour(view);
  const { top, bottom, degreesToVertical } = phaseBand(layout);
  solid.clear().quad(paddingLeft, top, paddingLeft + plotWidth, top, paddingLeft + plotWidth, bottom, paddingLeft, bottom);
  scope.gl.fill(solid, colour, mc ? 0.07 : 0.06);
  // The guides: 1 pixels dashes of 3 pixels with gaps of 4 pixels (the 2D setLineDash), at 0°, 90° and 180°.
  solid.clear();
  for (const degrees of [0, 90, 180]) {
    const vertical = Math.round(degreesToVertical(degrees)) + 0.5;
    for (let horizontal = paddingLeft; horizontal < paddingLeft + plotWidth; horizontal += 7 * pixelRatio) {
      const right = Math.min(paddingLeft + plotWidth, horizontal + 3 * pixelRatio);
      solid.quad(horizontal, vertical - pixelRatio / 2, right, vertical - pixelRatio / 2, right, vertical + pixelRatio / 2, horizontal, vertical + pixelRatio / 2);
    }
  }
  scope.gl.fill(solid, colour, 0.4);
  phaseVerticals = samplePhase(view, layout, traceWindow, phaseVerticals);
  paint(scope.gl, phaseVerticals, rightEdge, columnCount, colour, 1.4 * layout.pixelRatio, 0);
  paint(scope.gl, phaseVerticals, rightEdge, columnCount, view.PAL.fillPhaseSolid ?? colour, 0, phaseBand(layout).bottom);
}
