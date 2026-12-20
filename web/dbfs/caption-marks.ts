/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The closed captions on the scope: each caption row that came in as ANC, in its lane above the trace, at the time when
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

/** The lanes of rows, and the time of a fade, in ms. */
const LANES = 5, FADE_MS = 900;
/** The sprites to keep. Why: five minutes of speech is approx. 150 rows. */
const KEPT = 260;

/** What a row has on the screen. */
interface Shown { alpha: number; gone: boolean; x: number; left: number; right: number; y: number; h: number }
const shown = new Map<number, Shown>();
/** The rows drawn once, with their background: the scope's canvas gets no text (XTM#98, #113). */
const sprites = new Map<string, HTMLCanvasElement>();
let hovered = -1;
let lastMs = 0;
let scale = '';

/** Gives the picture of a row: the time it was said, then its words, on a dark strip. */
function sprite(r: SeenRow, px: number, dpr: number): HTMLCanvasElement | null {
  const key = `${r.seq}|${r.text}|${px}`;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) return null;
  // The axis of the scope is the local time, so the row's time is too.
  const t = new Date(captions.localMs(r.at));
  const tc = [t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  const small = `600 ${Math.round(px * 0.78)}px ui-monospace, "SF Mono", monospace`;
  const big = `600 ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  const pad = Math.round(5 * dpr);
  g.font = small;
  const tw = g.measureText(tc).width;
  g.font = big;
  c.width = Math.ceil(tw + g.measureText(r.text).width + pad * 3);
  c.height = Math.round(px * 1.6);
  g.fillStyle = 'rgba(0, 0, 0, 0.78)';
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 2 * dpr);
  g.fill();
  g.textBaseline = 'middle';
  g.font = small;
  g.fillStyle = '#ffd84a';
  g.fillText(tc, pad, c.height / 2 + dpr * 0.5);
  g.font = big;
  g.fillStyle = '#ffffff';
  g.fillText(r.text, pad * 2 + tw, c.height / 2 + dpr * 0.5);
  if (sprites.size >= KEPT) sprites.delete(sprites.keys().next().value!);
  sprites.set(key, c);
  return c;
}

/** Sets the row below the pointer at (x, y), and tells if there is one. Why: pointer-input.ts calls it on each move. */
export function hoverCaption(x: number | null, y: number): boolean {
  hovered = -1;
  if (x === null) return false;
  let near = 6 * (window.devicePixelRatio || 1);
  for (const [seq, s] of shown) {
    if (s.alpha > 0.4 && x >= s.left && x <= s.right && y >= s.y && y <= s.y + s.h) { hovered = seq; return true; }
    const d = Math.abs(x - s.x);
    if (s.alpha <= 0.4 && d < near) { near = d; hovered = seq; }
  }
  return hovered >= 0;
}

/** Draws the received caption rows. Why: renderFrame calls it for each frame. */
export function drawCaptionMarks(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, nowMs: number): void {
  const rows = v.showCaptions ? captions.received : [];
  if (!rows.length) { if (shown.size) shown.clear(); return; }
  const { dpr, padL, padT, plotW, plotH, maxX } = L;
  const capSec = v.getActiveSpanSeconds();
  const beta = v.beta || (v.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenom = v.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(v.timeMode);
  const step = Math.min(1, Math.max(0, nowMs - lastMs) / FADE_MS);
  lastMs = nowMs;
  const px = Math.round(Math.max(10, Math.min(15, plotH / dpr / 26)) * dpr);
  const pitch = Math.round(px * 1.6) + 3 * dpr;
  const lanes = Math.max(1, Math.min(LANES, Math.floor(plotH * 0.45 / pitch)));
  const top = Math.round(padT + 22 * dpr); // Below the watermark flags.
  // A new time scale or size: each row may show again.
  const now = `${v.timeMode}|${capSec}|${plotW}|${px}`;
  if (now !== scale) { scale = now; shown.clear(); }

  const xOf = (at: number): number => {
    const tau = Math.max(0, Math.min(1, (nowMs - captions.localMs(at)) / 1000 / capSec));
    return padL + plotW * (1 - (!warped ? tau : tau <= 0.00001 ? 0 : Math.log(1 + beta * tau) / logBetaDenom));
  };
  const edge = new Array<number>(lanes).fill(Infinity);
  const live = new Set<number>();
  const draw: [SeenRow, Shown, HTMLCanvasElement][] = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]!;
    if (nowMs - captions.localMs(r.at) > capSec * 1000) break; // Older ones are off the scope too.
    const c = sprite(r, px, dpr);
    if (!c) continue;
    live.add(r.seq);
    const x = Math.round(xOf(r.at));
    const lane = r.seq % lanes;
    // It begins at the moment it was said; near NOW it stays inside the plot until the trace carries it.
    const left = Math.min(x, maxX - c.width);
    let s = shown.get(r.seq);
    if (!s) { s = { alpha: r.seenMs && nowMs - r.seenMs < 4000 ? 0 : 1, gone: false, x, left, right: 0, y: 0, h: 0 }; shown.set(r.seq, s); }
    if (left + c.width + 6 * dpr > edge[lane]! || left < padL) s.gone = true;
    else if (!s.gone) edge[lane] = left;
    s.alpha = Math.max(0, Math.min(1, s.alpha + (s.gone ? -step : step)));
    Object.assign(s, { x, left, right: left + c.width, y: top + lane * pitch, h: c.height });
    draw.push([r, s, c]);
  }
  for (const k of shown.keys()) if (!live.has(k)) shown.delete(k);

  ctx.save();
  // The thin lines first: the moment that each row was said.
  ctx.strokeStyle = '#ffd84a';
  ctx.lineWidth = dpr;
  for (const [r, s] of draw) {
    const hot = r.seq === hovered;
    ctx.globalAlpha = hot ? 0.9 : 0.16 + 0.3 * s.alpha;
    ctx.beginPath();
    ctx.moveTo(s.x + 0.5, s.y);
    ctx.lineTo(s.x + 0.5, hot || s.alpha > 0 ? padT + plotH : s.y + pitch);
    ctx.stroke();
  }
  for (const [r, s, c] of draw) {
    if (r.seq === hovered || s.alpha <= 0) continue;
    ctx.globalAlpha = s.alpha;
    ctx.drawImage(c, s.left, s.y);
  }
  // The row below the pointer, over the others and inside the plot.
  const hot = draw.find(([r]) => r.seq === hovered);
  if (hot) {
    ctx.globalAlpha = 1;
    ctx.drawImage(hot[2], Math.max(padL, hot[1].left), hot[1].y);
  }
  ctx.restore();
}
