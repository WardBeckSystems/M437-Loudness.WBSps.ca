/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MOS (Media Object Server protocol) events on the loudness timeline: a small "M" flag at the foot of the plot where
 * each one happened (a running order made or changed, a cue, PLAY, STOP, a status, an object, a refusal), a thin line up
 * the plot, and its words beside the flag below the pointer.
 *
 * Why: the user asked for it (user, 2026-12-20: "mos events should show up on the timeline"). The feed is
 * src/app/mos-feed.ts (GET /api/mos/timeline). Amber: a message in; sky: one the Tap sent; red: refused.
 *
 * Used by: render.ts (after the watermark markers), pointer-input.ts (the hover).
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';
import { mosFeed, mosMarkText, type MosMark } from '../../../src/app/mos-feed';
import { cachedLayer } from './layer-cache';

const INCOMING = '#f59e0b', OUTGOING = '#38bdf8', REFUSED = '#ef4444';

/** A mark on the screen, for the hit test. */
interface VisibleMark { mark: MosMark; horizontal: number; vertical: number; radius: number }
const visible: VisibleMark[] = [];
let hovered: MosMark | null = null;

/** The owner of the cached flags and labels. */
const flagOwner = {};
/** The labels, drawn once each (no text on the scope's canvas: XTM (Ward-Beck XTM console) issues #98 and #113). */
const labels = new Map<string, HTMLCanvasElement>();

/** Gives the mark at (x, y) and sets it as the hovered one, or null. Why: pointer-input.ts calls it on each move. */
export function hoverMosMark(horizontal: number | null, vertical: number): MosMark | null {
  hovered = null;
  if (horizontal === null) return null;
  for (let index = visible.length - 1; index >= 0; index--) {
    const shown = visible[index];
    if (Math.abs(horizontal - shown.horizontal) <= shown.radius && Math.abs(vertical - shown.vertical) <= shown.radius * 1.4) { hovered = shown.mark; return hovered; }
  }
  return null;
}

/** The colour of a mark. */
const colourOf = (mark: MosMark) => (mark.refused ? REFUSED : mark.dir === 'in' ? INCOMING : OUTGOING);

/** Gives the flag of a colour, drawn once: a rounded square with an "M". */
function flagSprite(pixelRatio: number, colour: string): HTMLCanvasElement | null {
  const half = Math.ceil(7 * pixelRatio);
  return cachedLayer(flagOwner, colour, `${pixelRatio}`, 2 * half, 2 * half, (context) => {
    const size = 5.5 * pixelRatio;
    context.fillStyle = colour;
    context.beginPath();
    context.roundRect(half - size, half - size, 2 * size, 2 * size, 2 * pixelRatio);
    context.fill();
    context.fillStyle = '#111111';
    context.font = `bold ${Math.round(8 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('M', half, half + 0.5 * pixelRatio);
  });
}

/** Gives the label of a mark, drawn once: its words on a dark strip. */
function labelSprite(mark: MosMark, colour: string, pixelRatio: number): HTMLCanvasElement | null {
  const text = mosMarkText(mark);
  const key = `${text}|${pixelRatio}`;
  let canvas = labels.get(key);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const font = `600 ${Math.round(11 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  const pad = Math.round(5 * pixelRatio);
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width + pad * 2);
  canvas.height = Math.round(17 * pixelRatio);
  context.fillStyle = 'rgba(0, 0, 0, 0.82)';
  context.beginPath();
  context.roundRect(0, 0, canvas.width, canvas.height, 2 * pixelRatio);
  context.fill();
  context.font = font;
  context.textBaseline = 'middle';
  context.fillStyle = colour;
  context.fillText(text, pad, canvas.height / 2 + 0.5 * pixelRatio);
  if (labels.size > 60) labels.delete(labels.keys().next().value!);
  labels.set(key, canvas);
  return canvas;
}

/** Draws a flag and a line for each MOS event in the chart's span. Why: renderFrame calls it for each frame. */
export function drawMosMarks(view: DbfsView, context: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  visible.length = 0;
  const spanSeconds = view.getActiveSpanSeconds();
  const list = mosFeed.recent(spanSeconds * 1000);
  if (!list.length) return;
  const { paddingTop: plotTop, plotWidth: plotWidth, plotHeight: plotHeight, rightEdge: plotRight } = layout;
  const pixelRatio = layout.pixelRatio, plotLeft = layout.paddingLeft;
  const beta = view.beta || (view.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = view.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(view.timeMode);
  // just above the band where someone spoke
  const vertical = Math.round(plotTop + plotHeight - 14 * pixelRatio);
  context.save();
  for (const mark of list) {
    const ageSeconds = (nowMilliseconds - mosFeed.localMilliseconds(mark)) / 1000;
    if (ageSeconds < 0 || ageSeconds > spanSeconds) continue;
    const fraction = Math.max(0, Math.min(1, ageSeconds / spanSeconds));
    const warpedFraction = !warped ? fraction : (fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator);
    const horizontal = Math.round(plotLeft + plotWidth * (1 - warpedFraction));
    if (horizontal < plotLeft || horizontal > plotRight) continue;
    visible.push({ mark, horizontal, vertical, radius: 8 * pixelRatio });
    const colour = colourOf(mark), hot = hovered === mark;
    context.strokeStyle = colour;
    context.globalAlpha = hot ? 0.9 : 0.3;
    context.lineWidth = (hot ? 1.5 : 1) * pixelRatio;
    context.setLineDash([2 * pixelRatio, 3 * pixelRatio]);
    context.beginPath();
    context.moveTo(horizontal + 0.5, plotTop);
    context.lineTo(horizontal + 0.5, vertical - 6 * pixelRatio);
    context.stroke();
    context.setLineDash([]);
    context.globalAlpha = 1;
    const flag = flagSprite(pixelRatio, colour);
    if (flag) context.drawImage(flag, horizontal - flag.width / 2, vertical - flag.height / 2);
  }
  // the words of the hovered mark, beside its flag and inside the plot
  const shown = hovered && visible.find((candidate) => candidate.mark === hovered);
  if (shown) {
    const label = labelSprite(shown.mark, colourOf(shown.mark), pixelRatio);
    if (label) context.drawImage(label, Math.max(plotLeft, Math.min(plotRight - label.width, shown.horizontal + 10 * pixelRatio)), Math.round(shown.vertical - label.height - 8 * pixelRatio));
  }
  context.restore();
}
