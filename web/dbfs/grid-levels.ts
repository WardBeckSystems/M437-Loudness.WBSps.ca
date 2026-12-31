/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The levels of the horizontal reference grid (dBFS and the loudness standard's target and limit), and the levels that show.
 *
 * Why: the grid, the layout (the margin for the hints) and the scale use the same list.
 * Used by: graph.ts, layout.ts, reference-lines.ts.
 */
import { wireframeInk } from './palette-wireframe.ts';
import { LOUDNESS_STANDARDS, type LoudnessStandard } from './loudness-standards.ts';
import type { DbfsView } from '../dbfs-view';

/** One grid level: its decibels value, its colours and its label. Why: GRID_LEVELS is a list of them. */
export interface GridLevel { decibels: number; lineColour: string; labelColour: string; bold: boolean; label: string }

/**
 * The level of the lime line: −18 dBFS (0 VU (Volume Unit)).
 *
 * Why: one source for the lime level. The hover test and the scroll zoom (layout.ts limeVertical) and the glow of the
 * line (reference-lines.ts) use it. Before, the glow checked −20, a level that is not on the grid (Loudness#1).
 */
export const LIME_DECIBELS = -18;

/** Gives a plain grid level (grey, no hint); dim makes it darker. Why: most levels of the 6 decibels step are plain. */
const plain = (decibels: number, dim = false): GridLevel => ({ decibels, lineColour: dim ? 'rgba(71, 85, 105, 0.15)' : 'rgba(100, 116, 139, 0.18)', labelColour: dim ? '#475569' : '#64748b', bold: false, label: `${decibels} dBFS` });
/**
 * The grid levels: a standard 6 decibels step, +6 … −60.
 *
 * Why: the user asked for it (user, 2026-12-08: "this scale messes with things… make it standard"). The old scale was
 * +6 +3 0 −3 −4 −8 −12 −14 −16 −18 −20 −24, then a 4 decibels step. The references on the step keep their colour: the
 * sum's headroom, PEAK and 0 VU; the loudness target and the true peak limit follow the chosen standard.
 */
export const GRID_LEVELS: GridLevel[] = [
  { decibels: 6,   lineColour: 'rgba(239, 68, 68, 0.30)',   labelColour: '#ef4444', bold: true,  label: '+6 dBFS (SUM MAX)' },
  { decibels: 0,   lineColour: 'rgba(220, 38, 38, 0.34)',   labelColour: '#dc2626', bold: true,  label: '0 dBFS (PEAK)' },
  plain(-6),
  plain(-12),
  { decibels: LIME_DECIBELS, lineColour: 'rgba(74, 222, 128, 0.35)',  labelColour: '#4ade80', bold: true,  label: '-18 dBFS (0 VU)' },
  plain(-30), plain(-36), plain(-42, true), plain(-48, true), plain(-54, true), plain(-60, true),
];

/** Gives the target line and the true peak limit line of a loudness standard. Why: the two depend on the chosen standard. */
export function standardLevels(standard: LoudnessStandard): GridLevel[] {
  return [
    { decibels: standard.truePeakLimit, lineColour: 'rgba(245, 158, 11, 0.34)', labelColour: '#f59e0b', bold: true, label: `${standard.truePeakLimit} dBTP (TP MAX)` },
    { decibels: standard.target, lineColour: 'rgba(16, 185, 129, 0.28)', labelColour: '#10b981', bold: true, label: `${standard.target} ${standard.unit} (${standard.hint})` }
  ];
}

/** Gives the industry hint of a level in brackets ("(R128)", "(0 VU)" …), or '' for a plain number. Why: the scale shows it below the number. */
export function hintOf(level: GridLevel): string {
  const match = /\(([^)]+)\)/.exec(level.label);
  return match ? `(${match[1]})` : '';
}

/** Gives the levels that show. The 0 dBFS line needs show0DbfsLine; the levels above 0 need the sum trace (requirement 8). Why: drawGraph draws only these. */
export function activeGridLevels(view: DbfsView): GridLevel[] {
  const levels = [...GRID_LEVELS, ...standardLevels(LOUDNESS_STANDARDS[view.loudnessStandard])].sort((first, second) => second.decibels - first.decibels);
  return levels.map(level => ({ ...level, lineColour: wireframeInk(level.lineColour, level.bold ? '#808080' : '#303030'), labelColour: wireframeInk(level.labelColour, level.bold ? '#ffffff' : '#a0a0a0') })).filter(level => {
    if (level.decibels === 0 && !view.show0DbfsLine) return false;
    if (level.decibels > 0 && !view.showSum) return false;
    return true;
  });
}
