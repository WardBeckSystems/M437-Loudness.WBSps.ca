/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The geometry of the plot for one frame: the margins, the plot box, the change from dB to y, and the lime line
 * (−18 dBFS).
 *
 * Why: each drawing file uses the same geometry. Used by: render.ts, view-settings.ts and the drawing files.
 */
import type { DbfsView } from '../dbfs-view';

import { GRID_DBS, LIME_DB, hintOf } from './grid-levels';

/** The number of characters in the longest hint, with its brackets. Why: the left margin must hold it. */
const LONGEST_HINT = Math.max(...GRID_DBS.map((g) => hintOf(g).length));

/** The geometry of one frame, in device pixels. Why: computeLayout gives it to each drawing step. */
export interface ScopeLayout {
  W: number;
  H: number;
  dpr: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  plotW: number;
  plotH: number;
  maxX: number;
  limeY: number;
  bufLen: number;
  dbToY: (db: number) => number;
  /** The size of the scale's numbers, in device px. They grow with the scope, and the left margin grows with them. */
  scaleFont: number;
  /** The size of the industry hints below the numbers ("(BROADCAST)" …), in device px. */
  hintFont: number;
}

/**
 * The media query of a very small phone.
 *
 * Why: the user asked for it (user, 2026-12-11: "when really really small on a phone the rack screws and module names
 * should disappear"). The tops and feet go (wbs-modules.css, the same query), and the plot takes their room.
 */
const TINY = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse) and (max-height: 500px), (pointer: coarse) and (max-width: 500px)') : null;

/** Calculates the geometry of this frame. Why: render.ts and the drawing files call it once for each frame. */
export function computeLayout(v: DbfsView): ScopeLayout {
  const W = v.width;
  const H = v.height;
  const dpr = v.devicePixelRatio || 1;

  // The scope is modules (user, 2026-12-06: "the loudness analyzer should be modular now"). The plot keeps clear of
  // each module's top (WBS · screw · model) and its foot (dbfs-modules.css).
  const tiny = TINY?.matches ?? false;
  // On a phone the plot runs nearly to its right edge and the scale's numbers sit close to it (user, 2026-12-21: "the
  // loudness meter scale number can be padded less"): no room is wasted on a small screen.
  const padR = (tiny ? 10 : 28) * dpr;
  const scaleGap = (tiny ? 8 : 22) * dpr;
  const padT = (18 + (tiny ? 0 : 22)) * dpr;
  const padB = (26 + (tiny ? 0 : 24)) * dpr;
  // The scale has numbers only. The left margin is as wide as they need (user, 2026-12-05: "the scale and the text of
  // the scale should become numbers and the legend key should grow with it as needed"). "-24" is three characters of
  // a monospace font, each approx. 0.62 em wide. The size is half of the old size (user, 2026-12-05: "half the size
  // of these").
  const scaleFont = Math.round(Math.max(7 * dpr, Math.min(15 * dpr, (H - padT - padB) / 16.5 * 0.35)));
  // The industry hints are below their numbers, in brackets (user, 2026-12-05: "i miss the industry hints here. put
  // them below in brackets"). They are smaller. The margin is also as wide as the longest hint.
  const hintFont = Math.round(Math.max(6 * dpr, scaleFont * 0.5));
  const padL = Math.round(Math.max(scaleFont * 0.62 * 3, hintFont * 0.62 * LONGEST_HINT) + scaleGap);
  const plotW = Math.max(10, W - padL - padR);
  const plotH = Math.max(10, H - padT - padB);

  // The change from dB to y: −60 dBFS at the bottom, +6 dBFS at the top (for the sum of two signals).
  const minScaleDb = -60.0;
  const maxScaleDb = 6.0;
  const rangeScaleDb = maxScaleDb - minScaleDb; // 66 dB
  const dbToY = (db: number): number => padT + plotH * (1 - (Math.max(minScaleDb, Math.min(maxScaleDb, db)) - minScaleDb) / rangeScaleDb);
  const maxX = Math.round(padL + plotW);
  const limeY = Math.round(dbToY(LIME_DB));
  const bufLen = v.bufferSize;

  return { W, H, dpr, padL, padR, padT, padB, plotW, plotH, maxX, limeY, bufLen, dbToY, scaleFont, hintFont };
}
