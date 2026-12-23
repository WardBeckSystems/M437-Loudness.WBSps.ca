/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The dark scope palette (the default). It matches APK.audio and the usual colours of broadcast mastering scopes.
 *
 * Why: each other palette changes only some colours of this one. Used by: dbfs-view.ts, palette.ts (as PAL_DARK).
 */

/** Gives a new copy of the dark palette. Why: the view keeps its own copy, and the theme palettes start from it. */
export function createDarkPalette(): Record<string, string> {
  return {
    bg: '#07090c',
    grid: '#1a202c',
    gridTime: '#141824',
    gridRef: '#15803d',         // The −18 dBFS digital reference.
    gridTargetBrd: '#10b981',    // The −24 LUFS (Loudness Units relative to Full Scale) broadcast target (EBU (European Broadcasting Union) R128 / ATSC (Advanced Television Systems Committee) A/85).
    gridTargetStr: '#f97316',    // The −14 LUFS streaming target (an orange dotted line with orange text).
    gridWarn: '#d97706',        // The −3 dBFS headroom warning.
    gridClip: '#dc2626',        // The 0 dBFS ceiling.
    textMuted: '#64748b',
    textCyan: '#ffffff',        // Channel A (the left peak, white).
    textGold: '#ef4444',        // Channel B (the right peak, red).
    textSum: '#22c55e',         // The sum L + R (forest green).
    textDiff: '#06b6d4',        // The difference L + (−R) (cyan).
    textLufs: '#f4902c',        // The momentary loudness (LUFS), R244 G144 B44.
    textLufsS: '#c084fc',       // The short-term loudness (LUFS).
    textInteg: '#34d399',       // The integrated loudness (LUFS).
    lineL: '#ffffff',           // The left channel is white.
    lineR: '#ef4444',           // The right channel is red.
    lineSum: '#22c55e',         // The sum L + R is forest green.
    lineDiff: '#06b6d4',        // The difference L + (−R) is cyan.
    lineLufs: '#f4902c',
    fillL: 'rgba(255, 255, 255, 0.08)',
    fillR: 'rgba(239, 68, 68, 0.08)',
    fillSum: 'rgba(34, 197, 94, 0.09)',
    fillDiff: 'rgba(6, 182, 212, 0.08)',
    fillLufs: 'rgba(244, 144, 44, 0.14)',
    phase: 'rgba(168, 85, 247, 0.85)', // The phase band and its trace (MXL (Media eXchange Layer): blue).
    fillLufsSolid: '#3a2410', fillPhaseSolid: '#2a1846', // Solid and stacked (2026-12-10).
  };
}
