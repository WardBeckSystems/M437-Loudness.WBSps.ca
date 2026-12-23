/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Nielsen watermark markers along the top of the loudness scope: a green mark where the Tap found each one.
 * A hover shows the code, and a click pins the card with each field (watermark-card.ts).
 *
 * Why: the user sees where in the programme each code is. Used by: render.ts, pointer-input.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';
import { watermarkFeed, type WatermarkDetection } from '../../../src/app/watermark-feed';
import { cachedLayer } from './layer-cache';



/** A marker on the screen, for the hit test. Why: pointer-input.ts finds the marker below the pointer. */
export interface VisibleWatermark { d: WatermarkDetection; x: number; y: number; radius: number }

/** The markers drawn in the last frame. Why: watermarkHit tests against them. */
const visible: VisibleWatermark[] = [];
/** The detection below the pointer, or null. Why: the hovered marker is drawn brighter. */
let hovered: WatermarkDetection | null = null;

/** Sets the hovered detection. Why: pointer-input.ts calls it on each move. */
export function setHoveredWatermark(d: WatermarkDetection | null): void { hovered = d; }

/** Gives the marker at (x, y), or null. Why: pointer-input.ts shows or pins its card. */
export function watermarkHit(x: number, y: number): VisibleWatermark | null {
  for (let i = visible.length - 1; i >= 0; i--) {
    const m = visible[i];
    if (Math.abs(x - m.x) <= m.radius && Math.abs(y - m.y) <= m.radius * 1.6) return m;
  }
  return null;
}

/** Gives the value of a CSS custom property of the page, or the fallback. Why: the marker uses the theme's green. */
function token(name: string, fallback: string): string {
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v || fallback;
}

/** The owner of the cached flags. */
const flagOwner = {};

/**
 * Gives the flag of a marker (normal or hovered) on a small canvas centred on the flag's middle, with room for its glow.
 *
 * Why: drawWatermarkMarks copies it; buildFlag draws it again only when the pixel ratio or the theme's green changes.
 */
function flagSprite(dpr: number, green: string, hot: boolean): HTMLCanvasElement | null {
  const s = (hot ? 7 : 6) * dpr, blur = (hot ? 10 : 6) * dpr;
  const half = Math.ceil(s + blur * 2);
  return cachedLayer(flagOwner, hot ? 'hot' : 'flag', `${dpr}|${green}`, 2 * half, 2 * half, (c) => buildFlag(c, half, s, blur, dpr, green));
}

/** Draws one flag, its glow and its 'N' around (half, half) on the cached canvas. Why: flagSprite caches it. */
function buildFlag(ctx: CanvasRenderingContext2D, half: number, s: number, blur: number, dpr: number, green: string): void {
  ctx.shadowColor = green;
  ctx.shadowBlur = blur;
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.roundRect(half - s, half - s, 2 * s, 2 * s, 2 * dpr);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#04140a';
  ctx.font = `bold ${Math.round(9 * dpr)}px ui-monospace, "SF Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', half, half + 0.5 * dpr);
}

/** Draws a line and an 'N' flag for each detection in the capture window. Why: renderFrame calls it for each frame. */
export function drawWatermarkMarks(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, nowMs: number): void {
  visible.length = 0;
  const capSec = v.getActiveSpanSeconds();
  const list = watermarkFeed.recent(capSec * 1000);
  if (!list.length) return;
  const { dpr, padL, padT, plotW, plotH, maxX } = L;
  const beta = v.beta || (v.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenom = v.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(v.timeMode);
  const green = token('--accent-green', '#22c55e');
  const y = Math.round(padT + 9 * dpr);

  for (const d of list) {
    const ageSec = (nowMs - watermarkFeed.localMilliseconds(d)) / 1000;
    if (ageSec < 0 || ageSec > capSec) continue;
    const tau = Math.max(0, Math.min(1, ageSec / capSec));
    const u = !warped ? tau : (tau <= 0.00001 ? 0 : Math.log(1 + beta * tau) / logBetaDenom);
    const x = Math.round(padL + plotW * (1 - u));
    if (x < padL || x > maxX) continue;
    visible.push({ d, x, y, radius: 8 * dpr });
    const hot = hovered === d;

    ctx.save();
    // A thin line down the plot: where the code is in the loudness.
    ctx.strokeStyle = green;
    ctx.globalAlpha = hot ? 0.85 : 0.28;
    ctx.lineWidth = (hot ? 1.5 : 1) * dpr;
    ctx.setLineDash([2 * dpr, 3 * dpr]);
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 6 * dpr);
    ctx.lineTo(x + 0.5, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    // The flag: a lit green "N", drawn once with its glow (cached) and copied. Why: XTM.WBSps.ca#113: no shadowBlur
    // in each frame.
    ctx.globalAlpha = 1;
    const flag = flagSprite(dpr, green, hot);
    if (flag) ctx.drawImage(flag, x - flag.width / 2, y - flag.height / 2);
    ctx.restore();
  }
}
