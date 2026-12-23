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
export interface VisibleWatermark { detection: WatermarkDetection; horizontal: number; vertical: number; radius: number }

/** The markers drawn in the last frame. Why: watermarkHit tests against them. */
const visible: VisibleWatermark[] = [];
/** The detection below the pointer, or null. Why: the hovered marker is drawn brighter. */
let hovered: WatermarkDetection | null = null;

/** Sets the hovered detection. Why: pointer-input.ts calls it on each move. */
export function setHoveredWatermark(detection: WatermarkDetection | null): void { hovered = detection; }

/** Gives the marker at (x, y), or null. Why: pointer-input.ts shows or pins its card. */
export function watermarkHit(horizontal: number, vertical: number): VisibleWatermark | null {
  for (let index = visible.length - 1; index >= 0; index--) {
    const mark = visible[index];
    if (Math.abs(horizontal - mark.horizontal) <= mark.radius && Math.abs(vertical - mark.vertical) <= mark.radius * 1.6) return mark;
  }
  return null;
}

/** Gives the value of a CSS (Cascading Style Sheets) custom property of the page, or the fallback. Why: the marker uses the theme's green. */
function token(name: string, fallback: string): string {
  const styles = getComputedStyle(document.body).getPropertyValue(name).trim();
  return styles || fallback;
}

/** The owner of the cached flags. */
const flagOwner = {};

/**
 * Gives the flag of a marker (normal or hovered) on a small canvas centred on the flag's middle, with room for its glow.
 *
 * Why: drawWatermarkMarks copies it; buildFlag draws it again only when the pixel ratio or the theme's green changes.
 */
function flagSprite(pixelRatio: number, green: string, hot: boolean): HTMLCanvasElement | null {
  const size = (hot ? 7 : 6) * pixelRatio, blur = (hot ? 10 : 6) * pixelRatio;
  const half = Math.ceil(size + blur * 2);
  return cachedLayer(flagOwner, hot ? 'hot' : 'flag', `${pixelRatio}|${green}`, 2 * half, 2 * half, (canvas) => buildFlag(canvas, half, size, blur, pixelRatio, green));
}

/** Draws one flag, its glow and its 'N' around (half, half) on the cached canvas. Why: flagSprite caches it. */
function buildFlag(drawing: CanvasRenderingContext2D, half: number, size: number, blur: number, pixelRatio: number, green: string): void {
  drawing.shadowColor = green;
  drawing.shadowBlur = blur;
  drawing.fillStyle = green;
  drawing.beginPath();
  drawing.roundRect(half - size, half - size, 2 * size, 2 * size, 2 * pixelRatio);
  drawing.fill();
  drawing.shadowBlur = 0;
  drawing.fillStyle = '#04140a';
  drawing.font = `bold ${Math.round(9 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  drawing.textAlign = 'center';
  drawing.textBaseline = 'middle';
  drawing.fillText('N', half, half + 0.5 * pixelRatio);
}

/** Draws a line and an 'N' flag for each detection in the capture window. Why: renderFrame calls it for each frame. */
export function drawWatermarkMarks(styles: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  visible.length = 0;
  const spanSeconds = styles.getActiveSpanSeconds();
  const list = watermarkFeed.recent(spanSeconds * 1000);
  if (!list.length) return;
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight, rightEdge } = layout;
  const beta = styles.beta || (styles.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = styles.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(styles.timeMode);
  const green = token('--accent-green', '#22c55e');
  const vertical = Math.round(paddingTop + 9 * pixelRatio);

  for (const detection of list) {
    const ageSeconds = (nowMilliseconds - watermarkFeed.localMilliseconds(detection)) / 1000;
    if (ageSeconds < 0 || ageSeconds > spanSeconds) continue;
    const fraction = Math.max(0, Math.min(1, ageSeconds / spanSeconds));
    const scaled = !warped ? fraction : (fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator);
    const horizontal = Math.round(paddingLeft + plotWidth * (1 - scaled));
    if (horizontal < paddingLeft || horizontal > rightEdge) continue;
    visible.push({ detection, horizontal, vertical, radius: 8 * pixelRatio });
    const hot = hovered === detection;

    drawing.save();
    // A thin line down the plot: where the code is in the loudness.
    drawing.strokeStyle = green;
    drawing.globalAlpha = hot ? 0.85 : 0.28;
    drawing.lineWidth = (hot ? 1.5 : 1) * pixelRatio;
    drawing.setLineDash([2 * pixelRatio, 3 * pixelRatio]);
    drawing.beginPath();
    drawing.moveTo(horizontal + 0.5, vertical + 6 * pixelRatio);
    drawing.lineTo(horizontal + 0.5, paddingTop + plotHeight);
    drawing.stroke();
    drawing.setLineDash([]);
    // The flag: a lit green "N", drawn once with its glow (cached) and copied. Why: XTM.WBSps.ca#113: no shadowBlur
    // in each frame.
    drawing.globalAlpha = 1;
    const flag = flagSprite(pixelRatio, green, hot);
    if (flag) drawing.drawImage(flag, horizontal - flag.width / 2, vertical - flag.height / 2);
    drawing.restore();
  }
}
