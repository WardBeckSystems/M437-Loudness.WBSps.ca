/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The levels of the horizontal reference grid (dBFS and the LUFS targets), and the levels that show.
 *
 * Why: the grid, the layout (the margin for the hints) and the scale use the same list.
 * Used by: graph.ts, layout.ts, reference-lines.ts.
 */
import { wireframeInk } from './palette-wireframe';
import type { DbfsView } from '../dbfs-view';

/** One grid level: its dB value, its colours and its label. Why: GRID_DBS is a list of them. */
export interface GridLevel { db: number; lineCol: string; labelCol: string; bold: boolean; label: string }

/**
 * The level of the lime line: −18 dBFS (0 VU).
 *
 * Why: one source for the lime level. The hover test and the scroll zoom (layout.ts limeY) and the glow of the
 * line (reference-lines.ts) use it. Before, the glow checked −20, a level that is not on the grid (Loudness#1).
 */
export const LIME_DB = -18;

/** Gives a plain grid level (grey, no hint); dim makes it darker. Why: most levels of the 6 dB step are plain. */
const plain = (db: number, dim = false): GridLevel => ({ db, lineCol: dim ? 'rgba(71, 85, 105, 0.15)' : 'rgba(100, 116, 139, 0.18)', labelCol: dim ? '#475569' : '#64748b', bold: false, label: `${db} dBFS` });
/**
 * The grid levels: a standard 6 dB step, +6 … −60.
 *
 * Why: the user asked for it (user, 2026-12-08: "this scale messes with things… make it standard"). The old scale was
 * +6 +3 0 −3 −4 −8 −12 −14 −16 −18 −20 −24, then a 4 dB step. The references on the step keep their colour: the
 * sum's headroom, PEAK, 0 VU and BROADCAST.
 */
export const GRID_DBS: GridLevel[] = [
  { db: 6,   lineCol: 'rgba(239, 68, 68, 0.30)',   labelCol: '#ef4444', bold: true,  label: '+6 dBFS (SUM MAX)' },
  { db: 0,   lineCol: 'rgba(220, 38, 38, 0.34)',   labelCol: '#dc2626', bold: true,  label: '0 dBFS (PEAK)' },
  plain(-6),
  plain(-12),
  { db: LIME_DB, lineCol: 'rgba(74, 222, 128, 0.35)',  labelCol: '#4ade80', bold: true,  label: '-18 dBFS (0 VU)' },
  { db: -24, lineCol: 'rgba(16, 185, 129, 0.28)',  labelCol: '#10b981', bold: true,  label: '-24 LUFS (BROADCAST)' },
  plain(-30), plain(-36), plain(-42, true), plain(-48, true), plain(-54, true), plain(-60, true),
];

/** Gives the industry hint of a level in brackets ("(BROADCAST)", "(0 VU)" …), or '' for a plain number. Why: the scale shows it below the number. */
export function hintOf(g: GridLevel): string {
  const m = /\(([^)]+)\)/.exec(g.label);
  return m ? `(${m[1]})` : '';
}

/** Gives the levels that show. The 0 dBFS line needs show0DbfsLine; the levels above 0 need the sum trace (requirement 8). Why: drawGraph draws only these. */
export function activeGridDbs(v: DbfsView): GridLevel[] {
  return GRID_DBS.map(level => ({ ...level, lineCol: wireframeInk(level.lineCol, level.bold ? '#808080' : '#303030'), labelCol: wireframeInk(level.labelCol, level.bold ? '#ffffff' : '#a0a0a0') })).filter(g => {
    if (g.db === 0 && !v.show0DbfsLine) return false;
    if (g.db > 0 && !v.showSum) return false;
    return true;
  });
}
