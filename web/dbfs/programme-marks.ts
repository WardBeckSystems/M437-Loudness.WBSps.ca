/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The A/85 PROGRAMME loudness on the scope (programme.ts): where someone spoke, the PROGRAMME trace, and the dialnorm
 * line with its AGREE lamp.
 *
 * Why: the user asked for it on the loudness over time (user, 2026-12-17). A/85:2026-07 measures long-form content by
 * its dialogue (5.1.1, 5.2.2); dialnorm should agree with it within ±2 dB (section 6, 7.1).
 *
 * - A green band along the foot of the plot: the phrases in which Whisper heard words. Only those blocks count.
 * - The PROGRAMME trace, in the theme's ink (textCyan): its value each second, the whole programme so far (it settles 12 s late, for Whisper).
 * - The dialnorm line, dashed, at −dialnorm: green when it agrees with PROGRAMME, red when not, grey before a reading.
 * - The label, always there (user, 2026-12-17: "this should always be on what ever is on the loudness and the vu
 *   meters"; "the dialnorm should be right above the 180 phase, like just a little up"): a lamp, the name of what the
 *   meters read, PROGRAMME and its value, DN with the dialnorm. It sits just above the 180° PHASE line, at the right,
 *   at any height of the chart. Under 8 % speech it says FULL MIX (5.2.5). Before the Tap has a reading (it holds 12 s
 *   for Whisper), or with no Tap, the value is the chart's own integrated loudness of the same source (BS.1770, from
 *   the pick of the source) and it says FULL MIX; DN is -- with no Tap.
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

/** The labels, drawn once each (no text on the scope's canvas, XTM#98, #113). */
const labels = new Map<string, HTMLCanvasElement>();

function label(text: string, col: string, px: number, dpr: number): HTMLCanvasElement | null {
  const key = `${text}|${col}|${px}`;
  let c = labels.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) return null;
  const font = `600 ${px}px ui-monospace, "SF Mono", monospace`;
  const pad = Math.round(4 * dpr), lamp = Math.round(px * 0.7);
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width + lamp + pad * 3);
  c.height = Math.round(px * 1.5);
  g.fillStyle = 'rgba(0, 0, 0, 0.72)';
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 2 * dpr);
  g.fill();
  g.fillStyle = col;
  g.beginPath();
  g.arc(pad + lamp / 2, c.height / 2, lamp / 2, 0, Math.PI * 2);
  g.fill();
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(text, pad * 2 + lamp, c.height / 2 + dpr * 0.5);
  if (labels.size > 40) labels.delete(labels.keys().next().value!);
  labels.set(key, c);
  return c;
}

/**
 * Gives the label of the reading: "MASTER  PROGRAMME −23.8  DN 24", or FULL MIX under 8 % speech. `source`: the name
 * of what the meters read ('' leaves it out); `dialnorm` null: no Tap (DN --).
 */
export function readingText(lkfs: number | null, gated: boolean, dialnorm: number | null, buildup?: number | null, source = ''): string {
  const v = lkfs === null ? '--.-' : lkfs.toFixed(1).replace('-', '−');
  // A/85 5.2.7: a 5.1 flow's stereo downmix, as how much louder (+) or softer (−) it reads
  const dmx = buildup == null ? '' : `  DMX ${buildup >= 0 ? '+' : '−'}${Math.abs(buildup).toFixed(1)}`;
  return `${source ? `${source}  ` : ''}${gated ? 'PROGRAMME' : 'FULL MIX'} ${v}  DN ${dialnorm ?? '--'}${dmx}`;
}

/** The chart's own integrated loudness now (the last sample), or null before a gated block. */
function chartIntegrated(v: DbfsView): number | null {
  if (!v.count || !v.historyLufsIntegrated) return null;
  const i = v.historyLufsIntegrated[(v.head - 1 + v.bufferSize) % v.bufferSize];
  return i > -59.9 ? i : null;
}

/** Draws the overlay. Why: renderFrame calls it for each frame. */
export function drawProgrammeMarks(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, nowMs: number): void {
  const p = programme.p?.flow ? programme.p : null;
  const { dpr, padL, padT, plotW, plotH, maxX, dbToY } = L;
  const bandH = Math.max(3, Math.round(4 * dpr));
  if (!p) { drawLabel(v, ctx, L, null); return; }
  const capSec = v.getActiveSpanSeconds();
  const beta = v.beta || (v.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenom = v.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(v.timeMode);
  const xOf = (at: number): number => {
    const tau = Math.max(0, Math.min(1, (nowMs - programme.localMs(at)) / 1000 / capSec));
    return padL + plotW * (1 - (!warped ? tau : tau <= 0.00001 ? 0 : Math.log(1 + beta * tau) / logBetaDenom));
  };
  const old = (t: number): boolean => nowMs - programme.localMs(t) > capSec * 1000;
  ctx.save();

  // Where someone spoke: a band along the foot of the plot.
  ctx.fillStyle = SPEECH;
  if (markOn('speech')) for (const [a, e] of p.marks) {
    if (old(e)) continue;
    const x1 = xOf(a), x0 = xOf(e);
    ctx.fillRect(Math.min(x0, x1), padT + plotH - bandH, Math.max(1, Math.abs(x1 - x0)), bandH);
  }

  // The PROGRAMME trace (ON THE CHART ▸ PROG TRACE).
  if (markOn('trace')) {
  ctx.strokeStyle = v.PAL.textCyan ?? '#ffffff';
  ctx.lineWidth = 1.5 * dpr;
  ctx.beginPath();
  let pen = false;
  for (const [t, l] of p.history) {
    if (old(t) || l === null) { pen = false; continue; }
    const x = xOf(t), y = dbToY(l);
    if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    pen = true;
  }
  ctx.stroke();
  }

  // The dialnorm line and its lamp (ON THE CHART ▸ DN LINE).
  const col = p.agree === null ? GREY : p.agree ? GREEN : RED;
  const y = markOn('line') ? Math.round(dbToY(-p.dialnorm)) + 0.5 : -1;
  if (y >= 0) {
  ctx.strokeStyle = col;
  ctx.lineWidth = dpr;
  ctx.setLineDash([6 * dpr, 4 * dpr]);
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(padL, y);
  ctx.lineTo(maxX, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawLabel(v, ctx, L, p);
}

/** Draws the label just above the 180° PHASE line, at the right: always, whatever the meters read. */
function drawLabel(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, p: typeof programme.p): void {
  const { dpr, plotH, maxX } = L;
  const tap = p?.programme ?? null;
  const lkfs = tap ?? chartIntegrated(v);
  const col = p?.agree == null ? GREY : p.agree ? GREEN : RED;
  const px = Math.round(Math.max(10, Math.min(14, plotH / dpr / 28)) * dpr);
  // each part of the label a row of ON THE CHART (mark-parts.ts): its value there always, on the label while checked
  const gated = tap !== null && !!p?.gated, dn = p?.dialnorm ?? null, buildup = tap !== null ? p?.buildup : null;
  const name = meterName();
  const reading = `${gated ? 'PROGRAMME' : 'FULL MIX'} ${lkfs === null ? '--.-' : lkfs.toFixed(1).replace('-', '−')}`;
  const dnText = `DN ${dn ?? '--'}`;
  const dmxText = buildup == null ? '' : `DMX ${buildup >= 0 ? '+' : '−'}${Math.abs(buildup).toFixed(1)}`;
  showMark('name', name || '--'); showMark('reading', reading); showMark('dn', dnText); showMark('dmx', dmxText || '--');
  showMark('line', p ? `−${p.dialnorm} ${p.agree === null ? 'WAIT' : p.agree ? 'AGREES' : 'OFF'}` : '--');
  showMark('trace', p?.programme != null ? p.programme.toFixed(1).replace('-', '−') : '--');
  showMark('speech', p ? `${p.marks.length} MARK${p.marks.length === 1 ? '' : 'S'}` : '--');
  const text = [markOn('name') ? name : '', markOn('reading') ? reading : '', markOn('dn') ? dnText : '', markOn('dmx') ? dmxText : '']
    .filter(Boolean).join('  ');
  if (!text) return;
  const c = label(text, col, px, dpr);
  if (c) ctx.drawImage(c, Math.round(maxX - c.width - 4 * dpr), Math.round(phaseBand(L).yTop - c.height - 3 * dpr));
}
