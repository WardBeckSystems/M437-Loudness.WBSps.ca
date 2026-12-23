/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The scope palette of the WIREFRAME look: white lines on black, grey only where the grid must stand behind the traces.
 *
 * Why: the chart matches the look (user, 2026-12-23: "loudness should match wireframe with balc and white"). Used by:
 * palette.ts.
 */
/** Gives `colour`, or in the line-drawing looks (wireframe, blueprint) the white (or grey) ink that replaces it. Why: the colours written in the drawing files are not in the palette. */
export const wireframeInk = (colour: string, wireframe = '#ffffff'): string => (document.body.matches('.theme-wireframe, .theme-blueprint') ? wireframe : colour);

export const PAL_WIREFRAME: Record<string, string> = {
  bg: '#000000',
  grid: '#404040',
  gridTime: '#2a2a2a',
  gridRef: '#ffffff',
  gridTargetBrd: '#ffffff',
  gridTargetStr: '#ffffff',
  gridWarn: '#ffffff',
  gridClip: '#ffffff',
  textMuted: '#a0a0a0',
  textCyan: '#ffffff',
  textGold: '#ffffff',
  textSum: '#ffffff',
  textDiff: '#ffffff',
  textLufs: '#ffffff',
  textLufsS: '#ffffff',
  textInteg: '#ffffff',
  lineL: '#ffffff',
  lineR: '#ffffff',
  lineSum: '#ffffff',
  lineDiff: '#ffffff',
  lineLufs: '#ffffff',
  fillL: 'rgba(255, 255, 255, 0.08)',
  fillR: 'rgba(255, 255, 255, 0.08)',
  fillSum: 'rgba(255, 255, 255, 0.08)',
  fillDiff: 'rgba(255, 255, 255, 0.08)',
  fillLufs: 'rgba(255, 255, 255, 0.08)',
  phase: 'rgba(255, 255, 255, 0.6)',
  fillLufsSolid: '#262626',
  fillPhaseSolid: '#1a1a1a',
};
