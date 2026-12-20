/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The text of the HUD, and the warning on the canvas after 10 s without a signal.
 *
 * Why: both show the current values in each frame. Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import type { LiveLevels } from './live-levels';
import { timeModeSpec } from './time-modes';

/** Gives a level with one decimal, or '-INF' at −60 and below. Why: the HUD rows use one format. */
const fmt = (x: number) => (x > -60 ? x.toFixed(1) : '-INF');
/** Gives a level like fmt, with '+' above 0. Why: the sum and the difference can be above 0 dBFS. */
const fmtSigned = (x: number) => (x > -60 ? (x > 0 ? '+' : '') + x.toFixed(1) : '-INF');

/** The text, colour and display that this file last wrote to each HUD element. Why: a write of the same value still dirties the page's style, and the next canvas font set then forces a style recalc (XTM.WBSps.ca#98). */
const written = new WeakMap<HTMLElement, string>();

/** Writes the text into the element only when it changed. Why: updateHudReadout runs in each frame, and most values stay the same. */
function setText(el: HTMLElement | null | undefined, text: string): void {
  if (!el || written.get(el) === text) return;
  written.set(el, text);
  el.textContent = text;
}

/** Writes one style property only when it changed. Why: the same as setText, for the colour and the display. */
const styleSeen = new WeakMap<HTMLElement, Record<string, string>>();
function setStyle(el: HTMLElement | null | undefined, prop: 'color' | 'display', value: string): void {
  if (!el) return;
  let seen = styleSeen.get(el);
  if (!seen) { seen = {}; styleSeen.set(el, seen); }
  if (seen[prop] === value) return;
  seen[prop] = value;
  el.style[prop] = value;
}

/** Writes the newest values into the HUD rows, the time scale (or the signal-loss warning) and the clip count. Why: renderFrame calls it for each frame; only the changed values go to the DOM. */
export function updateHudReadout(v: DbfsView, live: LiveLevels, bufLen: number): void {
  if (!v.hudLeftChannel) return;
  const last = (v.head - 1 + bufLen) % bufLen;

  setText(v.hudLeftChannel, fmt(v.historyLeft[last]) + ' dBFS');
  setText(v.hudRightChannel, fmt(v.historyRight[last]) + ' dBFS');
  setText(v.hudSum, fmtSigned(v.historySum[last]) + ' dBFS');
  setText(v.hudDifference, fmtSigned(v.historyDifference[last]) + ' dBFS');
  setText(v.hudLufsMomentary, fmt(live.liveLufsM) + ' LUFS');
  setText(v.hudLufsShortTerm, fmt(live.liveLufsS) + ' LUFS');
  setText(v.hudLufsIntegrated, fmt(live.liveLufsI) + ' LUFS');
  setText(v.hudLra, (live.liveLra > 0 ? live.liveLra.toFixed(1) : '0.0') + ' LU');
  setText(v.hudMaximum, `L ${fmt(v.peakMaximumLeft)} | R ${fmt(v.peakMaximumRight)}`);

  if (v.hudTimeMode) {
    if (v.hasSignalLost) {
      setText(v.hudTimeMode, `⚠ LOSS OF SIGNAL (SILENCE > 10s)`);
      setStyle(v.hudTimeMode, 'color', `var(--dbfs-warn, ${WARN_FALLBACK})`);
    } else {
      setText(v.hudTimeMode, `ITU-R BS.1770-4 · ${timeModeSpec(v.timeMode).label}`);
      setStyle(v.hudTimeMode, 'color', '');
    }
  }

  if (v.clipCountLeft > 0 || v.clipCountRight > 0) {
    setStyle(v.hudClipRow, 'display', 'flex');
    setText(v.hudClips, String(v.clipCountLeft + v.clipCountRight));
  } else {
    setStyle(v.hudClipRow, 'display', 'none');
  }
}

/** The warning colour of a look without the token --dbfs-warn. Why: the warning must show even when the theme's stylesheet is not in yet. */
const WARN_FALLBACK = '#fbbf24';

/** The warning text, drawn one time for each pixel ratio and colour. Why: a font set on the shown canvas forces a style recalc in each frame (XTM.WBSps.ca#98: 1.2 s self time); a copy of a bitmap does not. */
let warnSprite: { dpr: number; color: string; img: OffscreenCanvas | HTMLCanvasElement; w: number } | null = null;

/** The warning colour, and the theme class and the flash it was read for. */
const warnColor = { key: '', color: WARN_FALLBACK };

/**
 * Gives the warning colour of the look: the token --dbfs-warn on the scope, set in each css/themes/<theme>.css.
 *
 * Why: one yellow cannot be read on the cream looks (XTM.WBSps.ca#155). It is read again when the look changes, and
 * one time for each flash, because a theme's stylesheet can come in after its class. Not in each frame: the read can
 * make the page calculate its styles (XTM.WBSps.ca#98).
 */
function warningColor(v: DbfsView, flash: number): string {
  const key = `${document.body.className}|${flash}`;
  if (v.canvas && key !== warnColor.key) {
    warnColor.key = key;
    warnColor.color = getComputedStyle(v.canvas).getPropertyValue('--dbfs-warn').trim() || WARN_FALLBACK;
  }
  return warnColor.color;
}

/** Gives the warning bitmap for this pixel ratio and colour, and makes it when one of them changed. Why: drawSignalLossWarning copies it in each frame. */
function warningSprite(dpr: number, color: string): { img: OffscreenCanvas | HTMLCanvasElement; w: number } | null {
  if (warnSprite && warnSprite.dpr === dpr && warnSprite.color === color) return warnSprite;
  const font = `bold ${Math.round(11 * dpr)}px ui-monospace, monospace`;
  const text = '⚠ LOSS OF SIGNAL (>10s)';
  // An OffscreenCanvas is not in the page, so its font set does not calculate the page's styles.
  const img: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  let c = img.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!c) return null;
  c.font = font;
  const w = Math.ceil(c.measureText(text).width) + 2;
  const h = Math.ceil(16 * dpr);
  img.width = w;
  img.height = h;
  // A size change clears the context state, so set the font again.
  c = img.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  c.font = font;
  c.textAlign = 'right';
  c.textBaseline = 'top';
  c.fillStyle = color;
  c.fillText(text, w - 1, 0);
  warnSprite = { dpr, color, img, w };
  return warnSprite;
}

/** Draws the flashing warning on the scope after 10 s without a signal. Why: a lost signal must be easy to see. */
export function drawSignalLossWarning(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, now: number): void {
  if (!v.hasSignalLost) return;
  const flashOn = Math.floor((now % 1200) / 600) === 0;
  if (!flashOn) return;
  const s = warningSprite(L.dpr, warningColor(v, Math.floor(now / 1200)));
  if (!s) return;
  // The right edge of the text is 32 px from the right of the canvas, as before.
  ctx.drawImage(s.img, Math.round(L.W - 32 * L.dpr - s.w + 1), Math.round(L.padT + 8 * L.dpr));
}
