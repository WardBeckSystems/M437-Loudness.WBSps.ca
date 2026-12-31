/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The text of the HUD, and the warning on the canvas after 10 s without a signal.
 *
 * Why: both show the current values in each frame. Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import type { LiveLevels } from './live-levels';
import { timeModeDescription } from './time-modes';
import { LOUDNESS_STANDARDS } from './loudness-standards';

/** Gives a level with one decimal, or '-INF' at −60 and below. Why: the HUD rows use one format. */
const fmt = (level: number) => (level > -60 ? level.toFixed(1) : '-INF');
/** Gives a level like format, with '+' above 0. Why: the sum and the difference can be above 0 dBFS. */
const formatSigned = (level: number) => (level > -60 ? (level > 0 ? '+' : '') + level.toFixed(1) : '-INF');

/** The text, colour and display that this file last wrote to each HUD element. Why: a write of the same value still dirties the page's style, and the next canvas font set then forces a style recalc (XTM.WBSps.ca#98). */
const written = new WeakMap<HTMLElement, string>();

/** Writes the text into the element only when it changed. Why: updateHudReadout runs in each frame, and most values stay the same. */
function setText(element: HTMLElement | null | undefined, text: string): void {
  if (!element || written.get(element) === text) return;
  written.set(element, text);
  element.textContent = text;
}

/** Writes one style property only when it changed. Why: the same as setText, for the colour and the display. */
const styleSeen = new WeakMap<HTMLElement, Record<string, string>>();
function setStyle(element: HTMLElement | null | undefined, property: 'color' | 'display', value: string): void {
  if (!element) return;
  let seen = styleSeen.get(element);
  if (!seen) { seen = {}; styleSeen.set(element, seen); }
  if (seen[property] === value) return;
  seen[property] = value;
  element.style[property] = value;
}

/** Writes the newest values into the HUD rows, the time scale (or the signal-loss warning) and the clip count. Why: renderFrame calls it for each frame; only the changed values go to the DOM (Document Object Model). */
export function updateHudReadout(view: DbfsView, live: LiveLevels, bufferLength: number): void {
  if (!view.hudLeftChannel) return;
  const last = (view.head - 1 + bufferLength) % bufferLength;

  setText(view.hudLeftChannel, fmt(view.historyLeft[last]) + ' dBFS');
  setText(view.hudRightChannel, fmt(view.historyRight[last]) + ' dBFS');
  setText(view.hudSum, formatSigned(view.historySum[last]) + ' dBFS');
  setText(view.hudDifference, formatSigned(view.historyDifference[last]) + ' dBFS');
  const unit = ' ' + LOUDNESS_STANDARDS[view.loudnessStandard].unit;
  setText(view.hudLufsMomentary, fmt(live.liveLufsMomentary) + unit);
  setText(view.hudLufsShortTerm, fmt(live.liveLufsShortTerm) + unit);
  setText(view.hudLufsIntegrated, fmt(live.liveLufsIntegrated) + unit);
  setText(view.hudLra, (live.liveLra > 0 ? live.liveLra.toFixed(1) : '0.0') + ' LU');
  setText(view.hudMaximum, `L ${fmt(view.peakMaximumLeft)} | R ${fmt(view.peakMaximumRight)}`);

  if (view.hudTimeMode) {
    if (view.hasSignalLost) {
      setText(view.hudTimeMode, `⚠ LOSS OF SIGNAL (SILENCE > 10s)`);
      setStyle(view.hudTimeMode, 'color', `var(--dbfs-warn, ${WARN_FALLBACK})`);
    } else {
      setText(view.hudTimeMode, `ITU-R BS.1770-4 · ${timeModeDescription(view.timeMode).label}`);
      setStyle(view.hudTimeMode, 'color', '');
    }
  }

  if (view.clipCountLeft > 0 || view.clipCountRight > 0) {
    setStyle(view.hudClipRow, 'display', 'flex');
    setText(view.hudClips, String(view.clipCountLeft + view.clipCountRight));
  } else {
    setStyle(view.hudClipRow, 'display', 'none');
  }
}

/** The warning colour of a look without the token --dbfs-warn. Why: the warning must show even when the theme's stylesheet is not in yet. */
const WARN_FALLBACK = '#fbbf24';

/** The warning text, drawn one time for each pixel ratio and colour. Why: a font set on the shown canvas forces a style recalc in each frame (XTM.WBSps.ca#98: 1.2 s self time); a copy of a bitmap does not. */
let warnSprite: { pixelRatio: number; color: string; image: OffscreenCanvas | HTMLCanvasElement; width: number } | null = null;

/** The warning colour, and the theme class and the flash it was read for. */
const warnColor = { key: '', color: WARN_FALLBACK };

/**
 * Gives the warning colour of the look: the token --dbfs-warn on the scope, set in each css/themes/<theme>.css.
 *
 * Why: one yellow cannot be read on the cream looks (XTM.WBSps.ca#155). It is read again when the look changes, and
 * one time for each flash, because a theme's stylesheet can come in after its class. Not in each frame: the read can
 * make the page calculate its styles (XTM.WBSps.ca#98).
 */
function warningColor(view: DbfsView, flash: number): string {
  const key = `${document.body.className}|${flash}`;
  if (view.canvas && key !== warnColor.key) {
    warnColor.key = key;
    warnColor.color = getComputedStyle(view.canvas).getPropertyValue('--dbfs-warn').trim() || WARN_FALLBACK;
  }
  return warnColor.color;
}

/** Gives the warning bitmap for this pixel ratio and colour, and makes it when one of them changed. Why: drawSignalLossWarning copies it in each frame. */
function warningSprite(pixelRatio: number, color: string): { image: OffscreenCanvas | HTMLCanvasElement; width: number } | null {
  if (warnSprite && warnSprite.pixelRatio === pixelRatio && warnSprite.color === color) return warnSprite;
  const font = `bold ${Math.round(11 * pixelRatio)}px ui-monospace, monospace`;
  const text = '⚠ LOSS OF SIGNAL (>10s)';
  // An OffscreenCanvas is not in the page, so its font set does not calculate the page's styles.
  const image: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  let canvas = image.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!canvas) return null;
  canvas.font = font;
  const width = Math.ceil(canvas.measureText(text).width) + 2;
  const height = Math.ceil(16 * pixelRatio);
  image.width = width;
  image.height = height;
  // A size change clears the context state, so set the font again.
  canvas = image.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  canvas.font = font;
  canvas.textAlign = 'right';
  canvas.textBaseline = 'top';
  canvas.fillStyle = color;
  canvas.fillText(text, width - 1, 0);
  warnSprite = { pixelRatio, color, image, width };
  return warnSprite;
}

/** Draws the flashing warning on the scope after 10 s without a signal. Why: a lost signal must be easy to see. */
export function drawSignalLossWarning(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, now: number): void {
  if (!view.hasSignalLost) return;
  const flashOn = Math.floor((now % 1200) / 600) === 0;
  if (!flashOn) return;
  const sprite = warningSprite(layout.pixelRatio, warningColor(view, Math.floor(now / 1200)));
  if (!sprite) return;
  // The right edge of the text is 32 pixels from the right of the canvas, as before.
  drawing.drawImage(sprite.image, Math.round(layout.width - 32 * layout.pixelRatio - sprite.width + 1), Math.round(layout.paddingTop + 8 * layout.pixelRatio));
}
