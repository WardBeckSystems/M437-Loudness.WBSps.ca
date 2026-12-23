/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sparkle: a star with four points, drawn on a canvas.
 *
 * Why: it is a drawing shape, not a part of the NTP (Network Time Protocol) markers. Used by: ntp-dots.ts (re-export for minute-markers.ts).
 */

/**
 * Draws a sparkle (✦): a star with four points, at (centre horizontal, centre vertical), with an optional rotation.
 *
 * Why: the minute markers flash with sparkles on the timeline (minute-markers.ts).
 */
export function drawSparkle(
  drawing: CanvasRenderingContext2D,
  cx: number,
  centreVertical: number,
  size: number,
  opacity: number,
  colour: string,
  rot: number = 0
): void {
  if (size <= 0.2 || opacity <= 0.01) return;
  drawing.save();
  drawing.translate(cx, centreVertical);
  if (rot !== 0) drawing.rotate(rot);
  drawing.globalAlpha = Math.max(0, Math.min(1, opacity));
  drawing.fillStyle = colour;

  // The body of the star (four points).
  drawing.beginPath();
  drawing.moveTo(0, -size);
  drawing.quadraticCurveTo(0, 0, size, 0);
  drawing.quadraticCurveTo(0, 0, 0, size);
  drawing.quadraticCurveTo(0, 0, -size, 0);
  drawing.quadraticCurveTo(0, 0, 0, -size);
  drawing.closePath();
  drawing.fill();

  // Thin rays in a cross for the bright sparkles.
  if (size >= 2.0 && opacity >= 0.4) {
    drawing.strokeStyle = colour;
    drawing.lineWidth = Math.max(0.6, size * 0.14);
    drawing.beginPath();
    drawing.moveTo(0, -size * 1.4);
    drawing.lineTo(0, size * 1.4);
    drawing.moveTo(-size * 1.4, 0);
    drawing.lineTo(size * 1.4, 0);
    drawing.stroke();
  }

  // The white core.
  drawing.fillStyle = '#ffffff';
  drawing.beginPath();
  drawing.arc(0, 0, Math.max(0.6, size * 0.26), 0, Math.PI * 2);
  drawing.fill();

  drawing.restore();
}
