/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The solid reference lines and their labels in the left margin, drawn on top of the traces.
 *
 * Why: the grid is the last drawing step of the graph layer. It is a separate file from the loudness zone
 * (loudness-zone.ts), which follows the DR knob. Used by: graph.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { hintOf, LIME_DECIBELS, type GridLevel } from './grid-levels';
import { cachedLayer } from './layer-cache';

// The loudness zone moved to loudness-zone.ts. graph.ts imports it from here.
export { zeroVuDbfs, drawLoudnessZone } from './loudness-zone';

/** The levels that show and the ones that keep their label. Why: the lines and the cached labels use the same choice. */
function visibleLevels(layout: ScopeLayout, grid: GridLevel[]): { shown: GridLevel[]; showLabel: Set<number>; keptVerticals: number[] } {
  // On a short graph (for example a phone in landscape), show fewer lines, so that the labels do not overlap.
  // The bold lines come first. A plain line stays only where there is room. A plain line without room goes fully
  // (the line and the label).
  const smallestGap = layout.scaleFont * 1.25;
  const keptVerticals: number[] = [];
  const showLabel = new Set<number>();
  const ranked = [...grid].sort((first, second) => Number(second.bold) - Number(first.bold));
  for (const level of ranked) {
    const vertical = layout.decibelsToVertical(level.decibels);
    if (keptVerticals.every(kept => Math.abs(kept - vertical) >= smallestGap)) { keptVerticals.push(vertical); showLabel.add(level.decibels); }
  }
  const shown = grid.filter((level) => showLabel.has(level.decibels) || level.bold || level.decibels === LIME_DECIBELS);
  return { shown, showLabel, keptVerticals };
}

/**
 * Draws the solid reference lines and their labels on top of the graph, with low contrast. Why: the levels need a scale.
 *
 * XTM.WBSps.ca#113: no shadowBlur in each frame. The plain lines are stroked in each frame (no shadow); the lime line's
 * hover glow and the labels in the left margin (with their soft shadows) are cached sprites, drawn again only when the
 * size, the pixel ratio, the theme (McCurdy or not) or the levels that show change.
 */
export function drawReferenceLines(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, grid: GridLevel[], mc: boolean): void {
  const { pixelRatio, paddingLeft, plotWidth, decibelsToVertical } = layout;
  const visible = visibleLevels(layout, grid);
  const glow = view.isHoveringLime && !mc;
  drawing.save();
  drawing.setLineDash([]); // Solid lines.
  for (const level of visible.shown) {
    const vertical = Math.round(decibelsToVertical(level.decibels));
    const isLimeLine = (level.decibels === LIME_DECIBELS); // The line under the hover test (layout.ts limeVertical).
    if (isLimeLine && glow) {
      const pad = Math.ceil(14 * pixelRatio);
      const sprite = cachedLayer(view, 'lime-glow', `${pixelRatio}|${plotWidth}`, Math.ceil(plotWidth) + 2 * pad, 2 * pad, (canvas) => buildLimeGlow(canvas, pixelRatio, plotWidth, pad));
      if (sprite) drawing.drawImage(sprite, paddingLeft - pad, vertical - pad);
      continue;
    }
    drawing.strokeStyle = isLimeLine && view.isHoveringLime ? '#4ade80' : level.lineColour;
    drawing.lineWidth = isLimeLine ? (view.isHoveringLime ? 2.0 * pixelRatio : 1.2 * pixelRatio) : 1.0 * pixelRatio;
    drawing.beginPath();
    drawing.moveTo(paddingLeft, vertical);
    drawing.lineTo(paddingLeft + plotWidth, vertical);
    drawing.stroke();
  }
  drawing.restore();
  // The labels: the left margin, from a cached sprite.
  const key = [pixelRatio, paddingLeft, layout.paddingTop, layout.plotHeight, layout.height, layout.scaleFont, layout.hintFont, mc ? 1 : 0, visible.shown.map((level) => level.decibels).join(',')].join('|');
  const labels = cachedLayer(view, 'scale-labels', key, Math.ceil(paddingLeft), layout.height, (canvas) => buildLabels(canvas, layout, visible, mc));
  if (labels) drawing.drawImage(labels, 0, 0);
}

/** Draws the lime line, lit, with its glow, along the middle of the sprite (pad from each edge). Why: the hover glow, cached. */
function buildLimeGlow(drawing: CanvasRenderingContext2D, pixelRatio: number, plotWidth: number, pad: number): void {
  drawing.strokeStyle = '#4ade80';
  drawing.lineWidth = 2.0 * pixelRatio;
  drawing.shadowColor = 'rgba(74, 222, 128, 0.8)';
  drawing.shadowBlur = 6 * pixelRatio;
  drawing.beginPath();
  drawing.moveTo(pad, pad);
  drawing.lineTo(pad + plotWidth, pad);
  drawing.stroke();
}

/** Draws the scale's numbers and their industry hints (with their soft shadows) on the cached margin sprite. */
function buildLabels(drawing: CanvasRenderingContext2D, layout: ScopeLayout, visible: ReturnType<typeof visibleLevels>, mc: boolean): void {
  const { pixelRatio, paddingLeft, decibelsToVertical } = layout;
  drawing.textAlign = 'right';
  drawing.textBaseline = 'middle';
  // Dark themes: a soft shadow makes it easy to read. McCurdy (cream paper): no shadow.
  if (!mc) {
    drawing.shadowColor = 'rgba(0, 0, 0, 0.95)';
    drawing.shadowBlur = 3 * pixelRatio;
  }
  for (const level of visible.shown) {
    if (!visible.showLabel.has(level.decibels)) continue;
    const vertical = Math.round(decibelsToVertical(level.decibels));
    const isLimeLine = (level.decibels === LIME_DECIBELS);
    drawing.fillStyle = (level.bold || isLimeLine) ? level.labelColour : (mc ? '#4a4740' : '#94a3b8');
    // Only the number. Its colour tells what it is (STREAM, BROADCAST …).
    drawing.font = `700 ${layout.scaleFont}px ui-monospace, "SF Mono", monospace`;
    drawing.fillText(`${level.decibels > 0 ? '+' : ''}${level.decibels}`, paddingLeft - 10 * pixelRatio, vertical);
    // Its industry hint below it, in brackets, when the next number below leaves room.
    const hint = hintOf(level);
    const below = vertical + layout.scaleFont * 0.5 + layout.hintFont * 0.5;
    if (hint && visible.keptVerticals.every((kept) => kept <= vertical + 1 || kept - layout.scaleFont * 0.4 >= below + layout.hintFont * 0.5)) {
      drawing.font = `700 ${layout.hintFont}px ui-monospace, "SF Mono", monospace`;
      drawing.fillText(hint, paddingLeft - 10 * pixelRatio, below);
    }
  }
}
