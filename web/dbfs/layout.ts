/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The geometry of the plot for one frame: the margins, the plot box, the change from decibels to y, and the lime line
 * (−18 dBFS).
 *
 * Why: each drawing file uses the same geometry. Used by: render.ts, view-settings.ts and the drawing files.
 */
import type { DbfsView } from '../dbfs-view';

import { GRID_LEVELS, LIME_DECIBELS, hintOf, standardLevels } from './grid-levels';
import { LOUDNESS_STANDARDS } from './loudness-standards';

/** The number of characters in the longest hint, with its brackets. Why: the left margin must hold it. */
const LONGEST_HINT = Math.max(...[...GRID_LEVELS, ...Object.values(LOUDNESS_STANDARDS).flatMap(standardLevels)].map((level) => hintOf(level).length));

/** The geometry of one frame, in device pixels. Why: computeLayout gives it to each drawing step. */
export interface ScopeLayout {
  width: number;
  height: number;
  pixelRatio: number;
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
  plotWidth: number;
  plotHeight: number;
  rightEdge: number;
  limeVertical: number;
  bufferLength: number;
  decibelsToVertical: (decibels: number) => number;
  /** The size of the scale's numbers, in device pixels. They grow with the scope, and the left margin grows with them. */
  scaleFont: number;
  /** The size of the industry hints below the numbers ("(BROADCAST)" …), in device pixels. */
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
export function computeLayout(view: DbfsView): ScopeLayout {
  const width = view.width;
  const height = view.height;
  const pixelRatio = view.devicePixelRatio || 1;

  // The scope is modules (user, 2026-12-06: "the loudness analyzer should be modular now"). The plot keeps clear of
  // each module's top (WBS (Ward-Beck Systems) · screw · model) and its foot (dbfs-modules.css).
  const tiny = TINY?.matches ?? false;
  // On a phone the plot runs nearly to its right edge and the scale's numbers sit close to it (user, 2026-12-21: "the
  // loudness meter scale number can be padded less"): no room is wasted on a small screen.
  const paddingRight = (tiny ? 10 : 28) * pixelRatio;
  const scaleGap = (tiny ? 8 : 22) * pixelRatio;
  const paddingTop = (18 + (tiny ? 0 : 22)) * pixelRatio;
  const paddingBottom = (26 + (tiny ? 0 : 24)) * pixelRatio;
  // The scale has numbers only. The left margin is as wide as they need (user, 2026-12-05: "the scale and the text of
  // the scale should become numbers and the legend key should grow with it as needed"). "-24" is three characters of
  // a monospace font, each approximately 0.62 em wide. The size is half of the old size (user, 2026-12-05: "half the size
  // of these").
  const scaleFont = Math.round(Math.max(7 * pixelRatio, Math.min(15 * pixelRatio, (height - paddingTop - paddingBottom) / 16.5 * 0.35)));
  // The industry hints are below their numbers, in brackets (user, 2026-12-05: "i miss the industry hints here. put
  // them below in brackets"). They are smaller. The margin is also as wide as the longest hint.
  const hintFont = Math.round(Math.max(6 * pixelRatio, scaleFont * 0.5));
  const paddingLeft = Math.round(Math.max(scaleFont * 0.62 * 3, hintFont * 0.62 * LONGEST_HINT) + scaleGap);
  const plotWidth = Math.max(10, width - paddingLeft - paddingRight);
  const plotHeight = Math.max(10, height - paddingTop - paddingBottom);

  // The change from decibels to y: −60 dBFS at the bottom, +6 dBFS at the top (for the sum of two signals).
  const lowestScaleDecibels = -60.0;
  const highestScaleDecibels = 6.0;
  const scaleRangeDecibels = highestScaleDecibels - lowestScaleDecibels; // 66 decibels
  const decibelsToVertical = (decibels: number): number => paddingTop + plotHeight * (1 - (Math.max(lowestScaleDecibels, Math.min(highestScaleDecibels, decibels)) - lowestScaleDecibels) / scaleRangeDecibels);
  const rightEdge = Math.round(paddingLeft + plotWidth);
  const limeVertical = Math.round(decibelsToVertical(LIME_DECIBELS));
  const bufferLength = view.bufferSize;

  return { width, height, pixelRatio, paddingLeft, paddingRight, paddingTop, paddingBottom, plotWidth, plotHeight, rightEdge, limeVertical, bufferLength, decibelsToVertical, scaleFont, hintFont };
}
