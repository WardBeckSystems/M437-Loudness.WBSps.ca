/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The A/85 PROGRAMME loudness on the scope (programme.ts): where someone spoke, the PROGRAMME trace, and the dialnorm
 * line with its AGREE lamp.
 *
 * Why: the user asked for it on the loudness over time (user, 2026-12-17). A/85:2026-07 measures long-form content by
 * its dialogue (5.1.1, 5.2.2); dialnorm should agree with it within ±2 decibels (section 6, 7.1).
 *
 * - A green band along the foot of the plot: the phrases in which Whisper heard words. Only those blocks count.
 * - The PROGRAMME trace, in the theme's ink (textCyan): its value each second, the whole programme so far (it settles 12 s late, for Whisper).
 * - The dialnorm line, dashed, at −dialnorm: green when it agrees with PROGRAMME, red when not, grey before a reading.
 * - The label, always there (user, 2026-12-17: "this should always be on what ever is on the loudness and the vu
 *   meters"; "the dialnorm should be right above the 180 phase, like just a little up"): a lamp, the name of what the
 *   meters read, PROGRAMME and its value, `DN` with the dialnorm. It sits just above the 180° PHASE line, at the right,
 *   at any height of the chart. Under 8 % speech it says FULL MIX (5.2.5). Before the Tap has a reading (it holds 12 s
 *   for Whisper), or with no Tap, the value is the chart's own integrated loudness of the same source (BS.1770, from
 *   the pick of the source) and it says FULL MIX; `DN` is -- with no Tap.
 *
 * Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';
import { programme, meterName } from '../programme';
import { phaseBand } from './phase-plot';
import { markOn, showMark } from './mark-parts';

const SPEECH = 'rgba(16, 185, 129, 0.55)';
const GREEN = '#10b981', RED = '#ef4444', GREY = 'rgba(160, 160, 160, 0.7)';

/** The labels, drawn once each (no text on the scope's canvas, XTM (Ward-Beck XTM console)#98, #113). */
const labels = new Map<string, HTMLCanvasElement>();

function label(text: string, colour: string, fontPixels: number, pixelRatio: number): HTMLCanvasElement | null {
  const key = `${text}|${colour}|${fontPixels}`;
  let canvas = labels.get(key);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  const drawing = canvas.getContext('2d');
  if (!drawing) return null;
  const font = `600 ${fontPixels}px ui-monospace, "SF Mono", monospace`;
  const pad = Math.round(4 * pixelRatio), lamp = Math.round(fontPixels * 0.7);
  drawing.font = font;
  canvas.width = Math.ceil(drawing.measureText(text).width + lamp + pad * 3);
  canvas.height = Math.round(fontPixels * 1.5);
  drawing.fillStyle = 'rgba(0, 0, 0, 0.72)';
  drawing.beginPath();
  drawing.roundRect(0, 0, canvas.width, canvas.height, 2 * pixelRatio);
  drawing.fill();
  drawing.fillStyle = colour;
  drawing.beginPath();
  drawing.arc(pad + lamp / 2, canvas.height / 2, lamp / 2, 0, Math.PI * 2);
  drawing.fill();
  drawing.font = font;
  drawing.textBaseline = 'middle';
  drawing.fillStyle = '#ffffff';
  drawing.fillText(text, pad * 2 + lamp, canvas.height / 2 + pixelRatio * 0.5);
  if (labels.size > 40) labels.delete(labels.keys().next().value!);
  labels.set(key, canvas);
  return canvas;
}

/**
 * Gives the label of the reading: "MASTER  PROGRAMME −23.8  `DN` 24", or FULL MIX under 8 % speech. `source`: the name
 * of what the meters read ('' leaves it out); `dialnorm` null: no Tap (`DN` --).
 */
export function readingText(lkfs: number | null, gated: boolean, dialnorm: number | null, buildup?: number | null, source = ''): string {
  const text = lkfs === null ? '--.-' : lkfs.toFixed(1).replace('-', '−');
  // A/85 5.2.7: a 5.1 flow's stereo downmix, as how much louder (+) or softer (−) it reads
  const dmx = buildup == null ? '' : `  DMX ${buildup >= 0 ? '+' : '−'}${Math.abs(buildup).toFixed(1)}`;
  return `${source ? `${source}  ` : ''}${gated ? 'PROGRAMME' : 'FULL MIX'} ${text}  DN ${dialnorm ?? '--'}${dmx}`;
}

/** The chart's own integrated loudness now (the last sample), or null before a gated block. */
function chartIntegrated(view: DbfsView): number | null {
  if (!view.count || !view.historyLufsIntegrated) return null;
  const index = view.historyLufsIntegrated[(view.head - 1 + view.bufferSize) % view.bufferSize];
  return index > -59.9 ? index : null;
}

/** Draws the overlay. Why: renderFrame calls it for each frame. */
export function drawProgrammeMarks(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  const programmeState = programme.programmeState?.flow ? programme.programmeState : null;
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight, rightEdge, decibelsToVertical } = layout;
  const bandHeight = Math.max(3, Math.round(4 * pixelRatio));
  if (!programmeState) { drawLabel(view, drawing, layout, null); return; }
  const spanSeconds = view.getActiveSpanSeconds();
  const beta = view.beta || (view.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = view.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(view.timeMode);
  const horizontalOf = (at: number): number => {
    const fraction = Math.max(0, Math.min(1, (nowMilliseconds - programme.localMilliseconds(at)) / 1000 / spanSeconds));
    return paddingLeft + plotWidth * (1 - (!warped ? fraction : fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator));
  };
  const old = (at: number): boolean => nowMilliseconds - programme.localMilliseconds(at) > spanSeconds * 1000;
  drawing.save();

  // Where someone spoke: a band along the foot of the plot.
  drawing.fillStyle = SPEECH;
  if (markOn('speech')) for (const [from, until] of programmeState.marks) {
    if (old(until)) continue;
    const right = horizontalOf(from), left = horizontalOf(until);
    drawing.fillRect(Math.min(left, right), paddingTop + plotHeight - bandHeight, Math.max(1, Math.abs(right - left)), bandHeight);
  }

  // The PROGRAMME trace (ON THE CHART ▸ `PROG` TRACE).
  if (markOn('trace')) {
  drawing.strokeStyle = view.PAL.textCyan ?? '#ffffff';
  drawing.lineWidth = 1.5 * pixelRatio;
  drawing.beginPath();
  let pen = false;
  for (const [at, loudness] of programmeState.history) {
    if (old(at) || loudness === null) { pen = false; continue; }
    const horizontal = horizontalOf(at), vertical = decibelsToVertical(loudness);
    if (pen) drawing.lineTo(horizontal, vertical); else drawing.moveTo(horizontal, vertical);
    pen = true;
  }
  drawing.stroke();
  }

  // The dialnorm line and its lamp (ON THE CHART ▸ `DN` LINE).
  const colour = programmeState.agree === null ? GREY : programmeState.agree ? GREEN : RED;
  const vertical = markOn('line') ? Math.round(decibelsToVertical(-programmeState.dialnorm)) + 0.5 : -1;
  if (vertical >= 0) {
  drawing.strokeStyle = colour;
  drawing.lineWidth = pixelRatio;
  drawing.setLineDash([6 * pixelRatio, 4 * pixelRatio]);
  drawing.globalAlpha = 0.8;
  drawing.beginPath();
  drawing.moveTo(paddingLeft, vertical);
  drawing.lineTo(rightEdge, vertical);
  drawing.stroke();
  drawing.setLineDash([]);
  drawing.globalAlpha = 1;
  }
  drawing.restore();
  drawLabel(view, drawing, layout, programmeState);
}

/** Draws the label just above the 180° PHASE line, at the right: always, whatever the meters read. */
function drawLabel(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, programmeState: typeof programme.programmeState): void {
  const { pixelRatio, plotHeight, rightEdge } = layout;
  const tap = programmeState?.programme ?? null;
  const lkfs = tap ?? chartIntegrated(view);
  const colour = programmeState?.agree == null ? GREY : programmeState.agree ? GREEN : RED;
  const fontPixels = Math.round(Math.max(10, Math.min(14, plotHeight / pixelRatio / 28)) * pixelRatio);
  // each part of the label a row of ON THE CHART (mark-parts.ts): its value there always, on the label while checked
  const gated = tap !== null && !!programmeState?.gated, dialNormalisation = programmeState?.dialnorm ?? null, buildup = tap !== null ? programmeState?.buildup : null;
  const name = meterName();
  const reading = `${gated ? 'PROGRAMME' : 'FULL MIX'} ${lkfs === null ? '--.-' : lkfs.toFixed(1).replace('-', '−')}`;
  const dialNormalisationText = `DN ${dialNormalisation ?? '--'}`;
  const dmxText = buildup == null ? '' : `DMX ${buildup >= 0 ? '+' : '−'}${Math.abs(buildup).toFixed(1)}`;
  showMark('name', name || '--'); showMark('reading', reading); showMark('dn', dialNormalisationText); showMark('dmx', dmxText || '--');
  showMark('line', programmeState ? `−${programmeState.dialnorm} ${programmeState.agree === null ? 'WAIT' : programmeState.agree ? 'AGREES' : 'OFF'}` : '--');
  showMark('trace', programmeState?.programme != null ? programmeState.programme.toFixed(1).replace('-', '−') : '--');
  showMark('speech', programmeState ? `${programmeState.marks.length} MARK${programmeState.marks.length === 1 ? '' : 'S'}` : '--');
  const text = [markOn('name') ? name : '', markOn('reading') ? reading : '', markOn('dn') ? dialNormalisationText : '', markOn('dmx') ? dmxText : '']
    .filter(Boolean).join('  ');
  if (!text) return;
  const canvas = label(text, colour, fontPixels, pixelRatio);
  if (canvas) drawing.drawImage(canvas, Math.round(rightEdge - canvas.width - 4 * pixelRatio), Math.round(phaseBand(layout).top - canvas.height - 3 * pixelRatio));
}
