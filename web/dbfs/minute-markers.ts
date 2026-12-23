/* Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The minute markers of the timeline: a dashed line, sparkles and the time label at each minute.
 *
 * Why: the markers are a live overlay, drawn on top of the graph in each frame. Used by: render.ts.
 */
import { wireframeInk } from './palette-wireframe.ts';
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { isWarpedMode } from './time-modes';
import { drawSparkle } from './ntp-dots';
import { bpmFeed } from '../../../src/app/bpm-feed';

/** The time labels, each drawn once on a small canvas of its own (at most LABELS_KEPT, the oldest goes first). */
const labels = new Map<string, HTMLCanvasElement>();
const LABELS_KEPT = 24;

/**
 * Draws a time label, centred on x with its top at y, from a cached bitmap: fillText's look (its fractional y kept).
 *
 * Why: XTM.WBSps.ca#113: the scope's GPU (Graphics Processing Unit) path draws the overlays straight on the shown canvas (no copy of a whole
 * frame); a font set or a text draw on a canvas in the page makes the page calculate its styles first (XTM (Ward-Beck XTM console)#70,
 * XTM.WBSps.ca#98), a copy of a bitmap does not. A label changes once a minute.
 */
function drawLabel(drawing: CanvasRenderingContext2D, text: string, font: string, colour: string, horizontal: number, vertical: number): void {
  const wholeVertical = Math.floor(vertical), verticalRemainder = vertical - wholeVertical;
  const key = `${text}|${font}|${colour}|${verticalRemainder.toFixed(2)}`;
  let canvas = labels.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    const drawing = canvas.getContext('2d');
    if (!drawing) return;
    drawing.font = font;
    const fontPixels = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '10');
    // An even width, so that the centre falls on a whole pixel as x does.
    canvas.width = 2 * Math.ceil((drawing.measureText(text).width + 4) / 2);
    canvas.height = Math.ceil(fontPixels * 1.5) + 2;
    drawing.font = font;
    drawing.textAlign = 'center';
    drawing.textBaseline = 'top';
    drawing.fillStyle = colour;
    drawing.fillText(text, canvas.width / 2, 1 + verticalRemainder);
    if (labels.size >= LABELS_KEPT) labels.delete(labels.keys().next().value!);
    labels.set(key, canvas);
  }
  drawing.drawImage(canvas, Math.round(horizontal) - canvas.width / 2, wholeVertical - 1);
}
/**
 * Draws a vertical line with sparkles at each minute (:00 s) on the timeline.
 *
 * The line moves with the waveform and is squeezed on the log scale. With a tempo (the BPM module,
 * src/app/bpm-feed.ts), the sparkles flash on the beat of the tempo at their own minute, counted from that minute.
 * They do not use the tempo that plays now (user, 2026-12-04).
 * Why: the minutes give the user a time reference in the history.
 */
export function drawMinuteMarkers(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight, rightEdge } = layout;
  const spanSeconds = view.getActiveSpanSeconds();
  const beta = view.beta || (view.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = view.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(view.timeMode);

  const isMcCurdy = document.body.classList.contains('theme-mccurdy') ||
                    document.body.classList.contains('theme-mccurdy-light');

  // The maximum age of the samples in the ring buffer.
  const greatestRecordedAgeSeconds = (view.count > 0 && view.captureSpeed > 0) ? (view.count / view.captureSpeed) : 0;

  // Find each minute (:00) in the capture window [nowMilliseconds - spanSeconds * 1000, nowMilliseconds].
  const startMilliseconds = nowMilliseconds - spanSeconds * 1000;
  const firstMinuteMilliseconds = Math.ceil(startMilliseconds / 60000) * 60000;
  const lastMinuteMilliseconds = Math.floor(nowMilliseconds / 60000) * 60000;

  // The labels' font: set only on the labels' own canvases (drawLabel). Why: no font set on the scope's canvas (XTM#70).
  const font = `bold ${Math.round(9.5 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  for (let minuteMilliseconds = firstMinuteMilliseconds; minuteMilliseconds <= lastMinuteMilliseconds; minuteMilliseconds += 60000) {
    const ageSeconds = (nowMilliseconds - minuteMilliseconds) / 1000;
    if (ageSeconds < 0 || ageSeconds > spanSeconds) continue;
    // While the buffer fills, do not draw markers older than the recorded history.
    if (view.count < view.bufferSize && ageSeconds > greatestRecordedAgeSeconds + 0.5) continue;

    // Calculate the x position for the time scale of the scope.
    const fraction = Math.max(0, Math.min(1, ageSeconds / spanSeconds));
    let horizontal: number;
    if (!warped) {
      horizontal = Math.round(paddingLeft + plotWidth * (1 - fraction));
    } else {
      const warped = fraction <= 0.00001 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator;
      horizontal = Math.round(paddingLeft + plotWidth * (1 - warped));
    }

    if (horizontal < paddingLeft || horizontal > rightEdge) continue;

    drawing.save();

    // 1. The vertical minute line.
    drawing.beginPath();
    drawing.setLineDash([3 * pixelRatio, 3 * pixelRatio]);
    drawing.strokeStyle = wireframeInk(isMcCurdy ? 'rgba(185, 28, 28, 0.45)' : 'rgba(56, 189, 248, 0.4)', 'rgba(255, 255, 255, 0.5)');
    drawing.lineWidth = 1.0 * pixelRatio;
    drawing.moveTo(horizontal, paddingTop);
    drawing.lineTo(horizontal, paddingTop + plotHeight);
    drawing.stroke();
    drawing.setLineDash([]);

    // 2. The sparkles on the minute line. They move and flash while the marker moves to the left.
    const hairSparkleCount = 4;
    const bpm = bpmFeed.bpmAt(minuteMilliseconds);
    // The beats since the sparkle's minute, at the tempo of that minute. Each beat is a flash that fades before the next.
    const beats = bpm ? (nowMilliseconds - minuteMilliseconds) * bpm / 60000 : 0;
    const burst = bpm ? Math.exp(-(beats - Math.floor(beats)) * 5) : 0;
    for (let hair = 0; hair < hairSparkleCount; hair++) {
      const hairSeed = hair * 79 + (minuteMilliseconds % 10000);
      // With a tempo, the sparkles climb one plot height in four bars (16 beats), one beat apart.
      const progress = bpm ? (((beats + hair * 4) / 16 + hairSeed * 0.15) % 1.0) : ((nowMilliseconds * 0.0004 + hairSeed * 0.15) % 1.0);
      const hairVertical = paddingTop + plotHeight * (1 - progress);
      const hairFlicker = bpm ? -0.2 + 1.2 * burst : Math.sin(nowMilliseconds * 0.006 + hairSeed);
      if (hairFlicker > -0.2) {
        const hairSize = (1.8 + (hairFlicker + 0.2) * 1.5) * pixelRatio;
        const hairColour = isMcCurdy
          ? ((hair % 3 === 0) ? '#b91c1c' : ((hair % 3 === 1) ? '#d97706' : '#78350f'))
          : ((hair % 3 === 0) ? '#38bdf8' : ((hair % 3 === 1) ? '#facc15' : '#ffffff'));
        const hairRotation = nowMilliseconds * 0.002 * (hair % 2 === 0 ? 1 : -1) + hairSeed;
        drawSparkle(drawing, horizontal, hairVertical, hairSize, (hairFlicker + 0.3) * 0.75, hairColour, hairRotation);
      }
    }

    // 3. The minute tick and the time of day on the lower axis.
    const minuteDate = new Date(minuteMilliseconds);
    const hours = String(minuteDate.getHours()).padStart(2, '0');
    const minutes = String(minuteDate.getMinutes()).padStart(2, '0');
    const ss = String(minuteDate.getSeconds()).padStart(2, '0');
    const timeLabel = `${hours}:${minutes}:${ss}`;

    drawing.strokeStyle = wireframeInk(isMcCurdy ? 'rgba(185, 28, 28, 0.7)' : 'rgba(56, 189, 248, 0.7)', 'rgba(255, 255, 255, 0.5)');
    drawing.lineWidth = 1.2 * pixelRatio;
    drawing.beginPath();
    drawing.moveTo(horizontal, paddingTop + plotHeight);
    drawing.lineTo(horizontal, paddingTop + plotHeight + 5 * pixelRatio);
    drawing.stroke();

    // Draw the label only when it is far enough from the edges.
    if (rightEdge - horizontal > 32 * pixelRatio && horizontal - paddingLeft > 24 * pixelRatio) {
      drawLabel(drawing, timeLabel, font, wireframeInk(isMcCurdy ? '#7f1d1d' : '#38bdf8'), horizontal, paddingTop + plotHeight + 6 * pixelRatio);
    }

    drawing.restore();
  }
}
