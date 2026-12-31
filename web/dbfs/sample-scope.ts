/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SAMPLES time scale: the audio samples (amplitude −1 … +1). The newest window starts at a rising zero crossing
 * of Channel A, so that a steady tone stands still. Each sample is a stem and a dot when there is room, else a line.
 *
 * Why: the user can see the waveform of a tone, not only its level. Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { applyThemePalette } from './palette';
import { readSampleTap, TAP_SIZE } from '../../../src/views/dbfs/sample-tap';

/** The amplitude grid lines and their dBFS labels. Why: the sample scope shows the amplitude, so the grid gives the dBFS. */
const AMPLITUDE_LINES = [
  { a: 1.0, label: '0 dBFS' },
  { a: 0.5012, label: '-6 dBFS' },
  { a: 0.1259, label: '-18 dBFS' },
];

/** Draws the SAMPLES view from the sample tap, or NO AUDIO. Why: renderFrame calls it in the 'samples' mode in place of the graph. */
export function drawSampleScope(view: DbfsView, layout: ScopeLayout): void {
  const drawing = view.context;
  if (!drawing) return;
  applyThemePalette(view);
  const palette = view.PAL;
  const pixelRatio = layout.pixelRatio;

  drawing.fillStyle = palette.bg;
  drawing.fillRect(0, 0, layout.width, layout.height);

  const middle = layout.paddingTop + layout.plotHeight / 2;
  const half = layout.plotHeight / 2 - 2 * pixelRatio;
  const amplitudeToVertical = (amplitude: number) => middle - Math.max(-1.05, Math.min(1.05, amplitude)) * half;

  // The amplitude grid (with dBFS labels at the left).
  drawing.font = `${10 * pixelRatio}px monospace`;
  drawing.textAlign = 'right';
  drawing.textBaseline = 'middle';
  drawing.lineWidth = 1;
  for (const line of AMPLITUDE_LINES) {
    for (const sign of [1, -1]) {
      const vertical = Math.round(amplitudeToVertical(line.a * sign)) + 0.5;
      drawing.strokeStyle = line.a === 1 ? palette.gridClip : line.a < 0.2 ? palette.gridRef : palette.grid;
      drawing.setLineDash(line.a === 1 ? [] : [4 * pixelRatio, 4 * pixelRatio]);
      drawing.beginPath();
      drawing.moveTo(layout.paddingLeft, vertical);
      drawing.lineTo(layout.rightEdge, vertical);
      drawing.stroke();
      drawing.fillStyle = palette.textMuted;
      drawing.fillText(line.label, layout.paddingLeft - 8 * pixelRatio, vertical);
    }
  }
  drawing.setLineDash([]);
  drawing.strokeStyle = palette.grid;
  drawing.beginPath();
  drawing.moveTo(layout.paddingLeft, Math.round(middle) + 0.5);
  drawing.lineTo(layout.rightEdge, Math.round(middle) + 0.5);
  drawing.stroke();

  const tapData = readSampleTap(view.audioEngine);
  if (!tapData) {
    drawing.fillStyle = palette.textMuted;
    drawing.textAlign = 'center';
    drawing.font = `${12 * pixelRatio}px monospace`;
    drawing.fillText('NO AUDIO', layout.paddingLeft + layout.plotWidth / 2, middle - 14 * pixelRatio);
    return;
  }

  // The window: as many samples as fit at minimum 5 pixels each (a power of two, 32 … TAP_SIZE/2).
  let count = 32;
  while (count * 2 <= TAP_SIZE / 2 && layout.plotWidth / (count * 2) >= 5 * pixelRatio) count *= 2;

  // The trigger: the last rising zero crossing of Channel A that has n samples after it.
  const { left: left, right: right, rate } = tapData;
  let start = TAP_SIZE - count;
  for (let index = TAP_SIZE - count; index > 0; index--) {
    if (left[index - 1] < 0 && left[index] >= 0) { start = index; break; }
  }
  const dx = layout.plotWidth / (count - 1);
  const horizontalOf = (index: number) => layout.paddingLeft + index * dx;

  // The time grid: 8 divisions, with labels in samples and in milliseconds.
  drawing.textAlign = 'center';
  drawing.textBaseline = 'top';
  for (let division = 0; division <= 8; division++) {
    const index = (division / 8) * count;
    const horizontal = Math.round(horizontalOf(Math.min(index, count - 1))) + 0.5;
    drawing.strokeStyle = palette.gridTime;
    drawing.beginPath();
    drawing.moveTo(horizontal, layout.paddingTop);
    drawing.lineTo(horizontal, layout.paddingTop + layout.plotHeight);
    drawing.stroke();
    drawing.fillStyle = palette.textMuted;
    drawing.fillText(division === 8 ? `${count} smp · ${((count / rate) * 1000).toFixed(2)} ms` : `${index}`, Math.min(horizontal, layout.rightEdge - 60 * pixelRatio), layout.paddingTop + layout.plotHeight + 6 * pixelRatio);
  }

  const stems = dx >= 5 * pixelRatio;
  const drawChannel = (samples: Float32Array, color: string, offset: number) => {
    drawing.strokeStyle = color;
    drawing.fillStyle = color;
    drawing.lineWidth = Math.max(1, pixelRatio);
    if (stems) {
      drawing.beginPath();
      for (let index = 0; index < count; index++) {
        const horizontal = horizontalOf(index) + offset;
        drawing.moveTo(horizontal, middle);
        drawing.lineTo(horizontal, amplitudeToVertical(samples[start + index]));
      }
      drawing.globalAlpha = 0.45;
      drawing.stroke();
      drawing.globalAlpha = 1;
      const radius = Math.min(3 * pixelRatio, dx * 0.28);
      for (let index = 0; index < count; index++) {
        drawing.beginPath();
        drawing.arc(horizontalOf(index) + offset, amplitudeToVertical(samples[start + index]), radius, 0, Math.PI * 2);
        drawing.fill();
      }
    } else {
      drawing.beginPath();
      for (let index = 0; index < count; index++) {
        const vertical = amplitudeToVertical(samples[start + index]);
        if (index === 0) drawing.moveTo(horizontalOf(index), vertical); else drawing.lineTo(horizontalOf(index), vertical);
      }
      drawing.stroke();
    }
  };
  // Move Channel B by a third of a sample, so that L and R samples at the same value both show.
  drawChannel(right, palette.lineR, stems ? dx / 3 : 0);
  drawChannel(left, palette.lineL, 0);
}
