/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The closed captions on the scope: each caption row that came in as ANC (Ancillary data), in its lane above the trace, at the time when
 * it was said.
 *
 * Why: the user asked for it (user, 2026-12-14: "in the loudness I would like to have a voice to text recognition over
 * time", "they can fade in on the time line as anc receptions with the time stamp", "we need a loudness anc over lay").
 * The M5040C captioner writes the rows and receives them back (ANC.WBSps.ca); its state gives them (captions.ts).
 *
 * - A row fades in when it is received, some seconds after it was said. A thin line marks the moment that it was said.
 * - It moves left with the trace. LANES rows are above each other, in turn, so that what follows has its own place.
 * - The newest row of a lane wins: a row that it would cover fades out to its thin line. Hold the pointer on a line (or a
 *   row) to read it.
 *
 * Used by: render.ts (after the watermark markers), pointer-input.ts (the hover).
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';
import { captions, type SeenRow } from '../../../src/app/captions-feed';
import { markOn } from './mark-parts';

/** The lanes of rows, and the time of a fade, in milliseconds. */
const LANES = 5, FADE_MILLISECONDS = 900;
/** The sprites to keep. Why: five minutes of speech is approximately 150 rows. */
const KEPT = 260;

/** What a row has on the screen. */
interface Shown { alpha: number; gone: boolean; horizontal: number; left: number; right: number; vertical: number; height: number }
const shown = new Map<number, Shown>();
/** The rows drawn once, with their background: the scope's canvas gets no text (XTM (Ward-Beck XTM console)#98, #113). */
const sprites = new Map<string, HTMLCanvasElement>();
let hovered = -1;
let lastMilliseconds = 0;
let scale = '';
/** True while the captions stand under the loudness line (loud), false while they stand over it (quiet). */
let under = true;

/**
 * Gives the zone of the captions, clear of the loudness line: under it when the sound is loud, else over it (user,
 * 2026-12-23: "the text should be either abive or below the line clearning out", "so in this cae the very loud").
 * Why the percentiles: a short dip or peak does not move every caption; 3 decibels between the two sides, so it does not flip.
 */
function zone(view: DbfsView, layout: ScopeLayout, spanSeconds: number, pitch: number): { top: number; lanes: number } {
  const { pixelRatio, paddingTop, plotHeight, decibelsToVertical } = layout;
  const samples = Math.min(view.count, Math.round(spanSeconds * view.captureSpeed));
  const levels: number[] = [];
  for (let age = 1; age <= samples; age += Math.max(1, Math.floor(samples / 300))) {
    const level = view.historyLufsMomentary[(view.head - age + layout.bufferLength) % layout.bufferLength]!;
    if (level > -60) levels.push(level);
  }
  levels.sort((first, second) => first - second);
  const at = (part: number): number => levels[Math.floor((levels.length - 1) * part)] ?? -60;
  if (levels.length) under = at(0.5) > (under ? -33 : -30);
  else under = false;
  const gap = 8 * pixelRatio;
  const ceiling = Math.round(paddingTop + 22 * pixelRatio); // Below the watermark flags.
  const floor = paddingTop + plotHeight - 3 * pixelRatio;
  const room = under ? floor - decibelsToVertical(at(0.1)) - gap : decibelsToVertical(at(0.9)) - gap - ceiling;
  const lanes = Math.max(1, Math.min(LANES, Math.floor(room / pitch)));
  return { top: under ? Math.round(floor - lanes * pitch) : ceiling, lanes };
}

/** Gives the picture of a row: the time it was said, then its words, on a dark strip. */
function sprite(row: SeenRow, fontPixels: number, pixelRatio: number): HTMLCanvasElement | null {
  const key = `${row.seq}|${row.text}|${fontPixels}`;
  let canvas = sprites.get(key);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  const drawing = canvas.getContext('2d');
  if (!drawing) return null;
  // The axis of the scope is the local time, so the row's time is too.
  const captionTime = new Date(captions.localMs(row.at));
  const tc = [captionTime.getHours(), captionTime.getMinutes(), captionTime.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
  const small = `600 ${Math.round(fontPixels * 0.78)}px ui-monospace, "SF Mono", monospace`;
  const big = `600 ${fontPixels}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  const pad = Math.round(5 * pixelRatio);
  drawing.font = small;
  const textWidth = drawing.measureText(tc).width;
  drawing.font = big;
  canvas.width = Math.ceil(textWidth + drawing.measureText(row.text).width + pad * 3);
  canvas.height = Math.round(fontPixels * 1.6);
  drawing.fillStyle = 'rgba(0, 0, 0, 0.78)';
  drawing.beginPath();
  drawing.roundRect(0, 0, canvas.width, canvas.height, 2 * pixelRatio);
  drawing.fill();
  drawing.textBaseline = 'middle';
  drawing.font = small;
  drawing.fillStyle = '#ffd84a';
  drawing.fillText(tc, pad, canvas.height / 2 + pixelRatio * 0.5);
  drawing.font = big;
  drawing.fillStyle = '#ffffff';
  drawing.fillText(row.text, pad * 2 + textWidth, canvas.height / 2 + pixelRatio * 0.5);
  if (sprites.size >= KEPT) sprites.delete(sprites.keys().next().value!);
  sprites.set(key, canvas);
  return canvas;
}

/** Sets the row below the pointer at (x, y), and tells if there is one. Why: pointer-input.ts calls it on each move. */
export function hoverCaption(horizontal: number | null, vertical: number): boolean {
  hovered = -1;
  if (horizontal === null) return false;
  let near = 6 * (window.devicePixelRatio || 1);
  for (const [sequence, seen] of shown) {
    if (seen.alpha > 0.4 && horizontal >= seen.left && horizontal <= seen.right && vertical >= seen.vertical && vertical <= seen.vertical + seen.height) { hovered = sequence; return true; }
    const distance = Math.abs(horizontal - seen.horizontal);
    if (seen.alpha <= 0.4 && distance < near) { near = distance; hovered = sequence; }
  }
  return hovered >= 0;
}

/** Draws the received caption rows. Why: renderFrame calls it for each frame. */
export function drawCaptionMarks(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  const rows = view.showCaptions && markOn('captions') ? captions.received : [];
  if (!rows.length) { if (shown.size) shown.clear(); return; }
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight, rightEdge } = layout;
  const spanSeconds = view.getActiveSpanSeconds();
  const beta = view.beta || (view.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = view.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(view.timeMode);
  const step = Math.min(1, Math.max(0, nowMilliseconds - lastMilliseconds) / FADE_MILLISECONDS);
  lastMilliseconds = nowMilliseconds;
  const fontPixels = Math.round(Math.max(10, Math.min(15, plotHeight / pixelRatio / 26)) * pixelRatio);
  const pitch = Math.round(fontPixels * 1.6) + 3 * pixelRatio;
  const { top, lanes } = zone(view, layout, spanSeconds, pitch);
  // A new time scale or size: each row may show again.
  const now = `${view.timeMode}|${spanSeconds}|${plotWidth}|${fontPixels}|${lanes}|${under}`;
  if (now !== scale) { scale = now; shown.clear(); }

  const horizontalOf = (at: number): number => {
    const fraction = Math.max(0, Math.min(1, (nowMilliseconds - captions.localMs(at)) / 1000 / spanSeconds));
    return paddingLeft + plotWidth * (1 - (!warped ? fraction : fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator));
  };
  const edge = new Array<number>(lanes).fill(Infinity);
  const live = new Set<number>();
  const draw: [SeenRow, Shown, HTMLCanvasElement][] = [];
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index]!;
    if (nowMilliseconds - captions.localMs(row.at) > spanSeconds * 1000) break; // Older ones are off the scope too.
    const canvas = sprite(row, fontPixels, pixelRatio);
    if (!canvas) continue;
    live.add(row.seq);
    const horizontal = Math.round(horizontalOf(row.at));
    const lane = row.seq % lanes;
    // It begins at the moment it was said; near NOW it stays inside the plot until the trace carries it.
    const left = Math.min(horizontal, rightEdge - canvas.width);
    let seen = shown.get(row.seq);
    if (!seen) { seen = { alpha: row.seenMs && nowMilliseconds - row.seenMs < 4000 ? 0 : 1, gone: false, horizontal, left, right: 0, vertical: 0, height: 0 }; shown.set(row.seq, seen); }
    if (left + canvas.width + 6 * pixelRatio > edge[lane]! || left < paddingLeft) seen.gone = true;
    else if (!seen.gone) edge[lane] = left;
    seen.alpha = Math.max(0, Math.min(1, seen.alpha + (seen.gone ? -step : step)));
    Object.assign(seen, { horizontal, left, right: left + canvas.width, vertical: top + lane * pitch, height: canvas.height } satisfies Partial<Shown>);
    draw.push([row, seen, canvas]);
  }
  for (const sequence of shown.keys()) if (!live.has(sequence)) shown.delete(sequence);

  drawing.save();
  // The thin lines first: the moment that each row was said.
  drawing.strokeStyle = '#ffd84a';
  drawing.lineWidth = pixelRatio;
  for (const [row, seen] of draw) {
    const hot = row.seq === hovered;
    drawing.globalAlpha = hot ? 0.9 : 0.16 + 0.3 * seen.alpha;
    drawing.beginPath();
    // The line stays on the captions' side of the loudness line; only the one below the pointer crosses the plot.
    drawing.moveTo(seen.horizontal + 0.5, hot ? paddingTop : seen.vertical);
    drawing.lineTo(seen.horizontal + 0.5, hot || under ? paddingTop + plotHeight : seen.vertical + pitch);
    drawing.stroke();
  }
  for (const [row, seen, canvas] of draw) {
    if (row.seq === hovered || seen.alpha <= 0) continue;
    drawing.globalAlpha = seen.alpha;
    drawing.drawImage(canvas, seen.left, seen.vertical);
  }
  // The row below the pointer, over the others and inside the plot.
  const hot = draw.find(([row]) => row.seq === hovered);
  if (hot) {
    drawing.globalAlpha = 1;
    drawing.drawImage(hot[2], Math.max(paddingLeft, hot[1].left), hot[1].vertical);
  }
  drawing.restore();
}
