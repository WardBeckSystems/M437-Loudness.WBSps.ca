/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The orange loudness zone and its threshold lines. They follow the DR knob of the XTM (Ward-Beck XTM console).
 *
 * Why: the zone has its own state (the DR's last reading and the hover on the DR knob). It is a separate job from
 * the reference grid. Used by: reference-lines.ts (re-export for graph.ts).
 */
import type { ScopeLayout } from './layout';
import { cachedLayer } from './layer-cache';

/**
 * The height of the orange zone, in decibels: the VU (Volume Unit) RANGE of the POD-22, from PR (−42) to 0 VU.
 *
 * Why: the user asked for it (user, 2026-12-05: "the orange range should be where the vu meter range currently is. so
 * as the DR dynamic range changes, the orange loudness bar moves with the DR"). 0 VU in dBFS comes from the DR's
 * reading (−18 dBFS at +4 dBu; src/audio/engine/reference.ts).
 */
const VU_RANGE_DECIBELS = 42;
/** The headroom from 0 VU to the upper orange line, in decibels. Why: the user asked for it (user, 2026-12-05: "it should move with 3 decibels of head room"). */
const HEADROOM_DECIBELS = 3;
/** Gives 0 VU in dBFS from the DR's reading (−18 when the model is not ready). Why: the zone and its lines move with the DR. */
export function zeroVuDbfs(): number {
  // The DR's own reading (src/views/xtm-view.ts): the CARD IN or `SYST` OUT sensitivity, or the McCurdy attenuator.
  const model = (window as any).xtmModel;
  if (!model?.levelDecibels) return -18;
  const sens: number = model.mode === 'A' ? model.levelDecibels(model.a.lvl) : model.mode === 'D' ? model.levelDecibels(model.d.lvl) : model.getMcCurdySensitivityDecibels();
  // `SYST` OUT reads in dBFS (0 VU is at it). The others read in dBu (+4 dBu = −18 dBFS).
  return model.mode === 'D' ? sens : -18 + (sens - 4);
}
/** The glow of the threshold lines: it stays HOLD_MILLISECONDS after the DR moves or is hovered, then fades in FADE_MILLISECONDS. Why: the lines show only while the user adjusts the DR. */
const HOLD_MILLISECONDS = 400, FADE_MILLISECONDS = 1500;
let lastTop = NaN, touchedAt = -Infinity, drHover = false;
if (typeof document !== 'undefined') {
  // A hover on the DR knob (src/views/xtm/skins/wbs/vintage-center.ts #instrument-knob) lights the lines.
  document.addEventListener('pointerover', (domEvent) => { if ((domEvent.target as Element)?.closest?.('#instrument-knob')) drHover = true; });
  document.addEventListener('pointerout', (domEvent) => {
    if ((domEvent.target as Element)?.closest?.('#instrument-knob') && !(domEvent.relatedTarget as Element | null)?.closest?.('#instrument-knob')) drHover = false;
  });
}
/** The owner of the cached threshold lines. */
const zoneOwner = {};

/**
 * Draws the threshold lines with their glows on the cached layer, at full strength: the orange pair and the red 0 VU.
 *
 * Why: the orange pair moves with the DR: PR at the bottom, 0 VU + 3 decibels headroom at the top (maximum 0 dBFS). A third
 * line, red, at 0 VU while the meter range moves (user, 2026-12-05: "in the orange lines being adjusted there should be
 * a red line indicating zero … a third temporary line for 0VU … where the 0VU would fall when the meter range is
 * moved"). It lights and fades with the orange pair.
 */
function buildThresholdLines(drawing: CanvasRenderingContext2D, layout: ScopeLayout, upperVertical: number, lowerVertical: number, zeroVertical: number): void {
  drawing.strokeStyle = 'rgba(249, 115, 22, 0.900)';
  drawing.shadowColor = 'rgba(249, 115, 22, 0.800)';
  drawing.shadowBlur = 8 * layout.pixelRatio;
  drawing.lineWidth = 1.5 * layout.pixelRatio;
  drawing.setLineDash([]);
  drawing.beginPath();
  for (const vertical of [upperVertical, lowerVertical]) {
    drawing.moveTo(layout.paddingLeft, vertical);
    drawing.lineTo(layout.paddingLeft + layout.plotWidth, vertical);
  }
  drawing.stroke();
  drawing.strokeStyle = 'rgba(239, 68, 68, 0.950)';
  drawing.shadowColor = 'rgba(239, 68, 68, 0.800)';
  drawing.beginPath();
  drawing.moveTo(layout.paddingLeft, zeroVertical);
  drawing.lineTo(layout.paddingLeft + layout.plotWidth, zeroVertical);
  drawing.stroke();
}

/** Draws the orange zone, and its threshold lines while the DR is adjusted. Why: drawGraph draws it under the grid. */
export function drawLoudnessZone(drawing: CanvasRenderingContext2D, layout: ScopeLayout, mc: boolean): void {
  const top = zeroVuDbfs();
  const zoneTop = layout.decibelsToVertical(top), zoneBottom = layout.decibelsToVertical(top - VU_RANGE_DECIBELS);
  drawing.save();
  drawing.fillStyle = mc ? 'rgba(249, 115, 22, 0.08)' : 'rgba(249, 115, 22, 0.06)';
  drawing.fillRect(layout.paddingLeft, zoneTop, layout.plotWidth, zoneBottom - zoneTop);
  // A solid upper and lower threshold. They show only while the DR is touched (user, 2026-12-05: "the tick orange
  // lines should only show up when being adjusted … hover over glow orange move glow then fade away"). They are lit
  // while the DR knob is hovered or its reading moves, then they fade in FADE_MILLISECONDS.
  const now = performance.now();
  if (top !== lastTop) { if (!Number.isNaN(lastTop)) touchedAt = now; lastTop = top; } // Not on the first frame.
  if (drHover) touchedAt = now;
  const opacity = Math.min(1, Math.max(0, 1 - (now - touchedAt - HOLD_MILLISECONDS) / FADE_MILLISECONDS));
  if (opacity > 0) {
    // The lines and their glows at full strength, drawn once for each place of the DR (cached), then copied at the
    // fade's alpha. Why: XTM.WBSps.ca#113: no shadowBlur in each frame.
    const upperVertical = Math.round(layout.decibelsToVertical(Math.min(0, top + HEADROOM_DECIBELS))) + 0.5;
    const lowerVertical = Math.round(zoneBottom) + 0.5;
    const zeroVertical = Math.round(zoneTop) + 0.5;
    const key = [layout.pixelRatio, layout.paddingLeft, layout.plotWidth, upperVertical, lowerVertical, zeroVertical].join('|');
    const canvas = cachedLayer(zoneOwner, 'dr-lines', key, layout.width, layout.height, (canvas) => buildThresholdLines(canvas, layout, upperVertical, lowerVertical, zeroVertical));
    if (canvas) { drawing.globalAlpha = opacity; drawing.drawImage(canvas, 0, 0); }
  }
  drawing.restore();
}
