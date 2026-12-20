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
import { type TraceWindow, kAtX } from './trace-window';
import { pyrSample } from './pyramid';
import { cachedLayer } from './layer-cache';

/** The sum level, in dBFS, at or below which the phase shows 0°. Why: silence has no phase. */
const SILENT_DB = -58;

/** The geometry of the phase band: its top and bottom y, and the change from degrees to y. Why: each part of the plot uses it. */
export function phaseBand(L: ScopeLayout): { yTop: number; yBot: number; degToY: (deg: number) => number } {
  const yTop = L.dbToY(-46), yBot = L.dbToY(-60);   // The band at the bottom.
  return { yTop, yBot, degToY: (deg: number) => yBot - (deg / 180) * (yBot - yTop) };
}

/** Gives the colour of the phase trace and its scale. */
export const phaseColour = (v: DbfsView): string => v.PAL.phase ?? 'rgba(168, 85, 247, 0.85)';

/** Draws the band, the guide lines and the scale, under the trace. Why: the first part of the phase plot. */
export function drawPhaseScale(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, mc: boolean): void {
  const { dpr, padL, plotW } = L;
  const { yTop, yBot, degToY } = phaseBand(L);
  const phaseCol = phaseColour(v);
  ctx.save();
  ctx.fillStyle = phaseCol; ctx.globalAlpha = mc ? 0.07 : 0.06;
  ctx.fillRect(padL, yTop, plotW, yBot - yTop);
  ctx.globalAlpha = 1;
  ctx.setLineDash([3 * dpr, 4 * dpr]);
  ctx.lineWidth = 1 * dpr;
  ctx.strokeStyle = phaseCol; ctx.globalAlpha = 0.4;
  for (const d of [0, 90, 180]) {
    const y = Math.round(degToY(d)) + 0.5;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.font = `bold ${Math.round(10 * dpr)}px ui-monospace, "SF Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillStyle = phaseCol;
  const xr = padL + plotW - 4 * dpr;
  ctx.textBaseline = 'top';    ctx.fillText('180° PHASE', xr, yTop + 2 * dpr);
  ctx.textBaseline = 'middle'; ctx.fillText('90°', xr, degToY(90));
  ctx.textBaseline = 'bottom'; ctx.fillText('0°', xr, yBot - 2 * dpr);
  ctx.restore();
}

/**
 * Draws the three labels of the phase scale (180° PHASE, 90°, 0°) from a cached sprite. Why: the GPU path draws the
 * band and the trace on its layer, and these on the shown canvas over it; drawn once, not three fillTexts in each frame.
 */
export function drawPhaseLabels(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout): void {
  const { dpr, padL, plotW } = L;
  const { yTop, yBot, degToY } = phaseBand(L);
  const xr = padL + plotW - 4 * dpr;
  // The sprite covers the right end of the band: the widest label and the band's height.
  const x0 = Math.floor(xr - 90 * dpr), y0 = Math.floor(yTop), w = Math.ceil(xr - x0 + 2), h = Math.ceil(yBot - y0 + 2);
  const col = phaseColour(v);
  const cv = cachedLayer(v, 'phase-labels', `${dpr}|${padL}|${plotW}|${yTop}|${yBot}|${col}`, w, h, (c) => {
    c.translate(-x0, -y0);
    c.font = `bold ${Math.round(10 * dpr)}px ui-monospace, "SF Mono", monospace`;
    c.textAlign = 'right';
    c.fillStyle = col;
    c.textBaseline = 'top';
    c.fillText('180° PHASE', xr, yTop + 2 * dpr);
    c.textBaseline = 'middle'; c.fillText('90°', xr, degToY(90));
    c.textBaseline = 'bottom'; c.fillText('0°', xr, yBot - 2 * dpr);
  });
  if (cv) ctx.drawImage(cv, x0, y0);
}

/** Draws the 90° and 0° labels again, on top of the fill. Why: the last part of the phase plot. */
export function drawPhaseLabelsOver(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout): void {
  const { dpr, padL, plotW } = L;
  const { yBot, degToY } = phaseBand(L);
  const xr = padL + plotW - 4 * dpr;
  ctx.save();
  ctx.font = `bold ${Math.round(10 * dpr)}px ui-monospace, "SF Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillStyle = phaseColour(v);
  ctx.textBaseline = 'middle'; ctx.fillText('90°', xr, degToY(90));
  ctx.textBaseline = 'bottom'; ctx.fillText('0°', xr, yBot - 2 * dpr);
  ctx.restore();
}

/**
 * Samples the phase trace: one y for each pixel column from maxX (c = 0) to minX, written into out (grown when short).
 * It is smoothed like the level traces when the history is squeezed.
 *
 * Why: the 2D path and the WebGL path (gl-traces.ts) draw the same points.
 */
export function samplePhase(v: DbfsView, L: ScopeLayout, win: TraceWindow, out: Float32Array): Float32Array {
  const { padL, plotW, maxX, bufLen } = L;
  const { minX, targetSamples, startIdx } = win;
  const { degToY } = phaseBand(L);
  const numCols = maxX - minX;
  if (out.length < numCols + 1) out = new Float32Array(numCols + 1);
  const kAt = (x: number): number => kAtX(v, L, win, x)[0];
  const absBase = v.absoluteCount - targetSamples;
  const usePyr = v.pyramid.has(v.historyPhase) && v.pyramidFor === v.historyLeft;
  for (let c = 0; c <= numCols; c++) {
    const px = maxX - c;
    const k = kAt(px);
    const spp = kAt(px + 0.5) - kAt(px - 0.5);
    let r: number;
    if (usePyr && spp > 1.5) {
      const pos = 1 - Math.max(0, Math.min(1, (px - padL) / plotW));
      r = pyrSample(v, v.historyPhase, absBase + k, spp, pos, true);
    } else {
      const k0 = Math.floor(k), k1 = Math.min(targetSamples - 1, k0 + 1), f = k - k0;
      r = v.historyPhase[(startIdx + k0) % bufLen]! * (1 - f) + v.historyPhase[(startIdx + k1) % bufLen]! * f;
    }
    // Silence has no phase: it shows 0°. Thus the solid fill shows only where there is sound.
    const lvl = v.historySum[(startIdx + Math.floor(k)) % bufLen]!;
    const deg = lvl <= SILENT_DB ? 0 : 180 - Math.acos(Math.max(-1, Math.min(1, r))) * 180 / Math.PI;
    out[c] = degToY(deg);
  }
  return out;
}

/** The ys of the 2D path, kept between frames. Why: no new array in each frame. */
let ys2d: Float32Array = new Float32Array(2048);

/** Draws the phase band, its scale and the phase trace with a solid fill, on a 2D context. Why: drawGraph calls it when plotPhase is on (the 2D path). */
export function drawPhasePlot(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, win: TraceWindow, mc: boolean): void {
  const { dpr, maxX } = L;
  const { minX } = win;
  const { yBot } = phaseBand(L);
  const phaseCol = phaseColour(v);
  drawPhaseScale(v, ctx, L, mc);

  ys2d = samplePhase(v, L, win, ys2d);
  ctx.beginPath();
  const numCols = maxX - minX;
  for (let c = 0; c <= numCols; c++) {
    if (c === 0) ctx.moveTo(maxX, ys2d[0]!); else ctx.lineTo(maxX - c, ys2d[c]!);
  }
  ctx.strokeStyle = phaseCol;
  ctx.lineWidth = 1.4 * dpr;
  ctx.stroke();
  // Solid from 0° up to the trace, on top of the loudness (stacked, 2026-12-10).
  ctx.lineTo(minX, yBot);
  ctx.lineTo(maxX, yBot);
  ctx.closePath();
  ctx.fillStyle = v.PAL.fillPhaseSolid ?? phaseCol;
  ctx.fill();
  // The scale on top of the fill.
  drawPhaseLabelsOver(v, ctx, L);
}
