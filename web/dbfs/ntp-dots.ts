/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The time-check markers on the timeline: a maple leaf at each time receipt, with a line and a badge on hover.
 *
 * Why: the user sees when the clock was synchronized, on the same time axis as the audio. Used by: render.ts,
 * pointer-input.ts (through v.visibleNtpDots).
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import type { VisibleNtpDot, NtpReceipt } from '../../../src/time/ntp-types';
import { ntpService } from '../../../src/time/ntp-service';
import { isWarpedMode } from './time-modes';

// drawSparkle moved to sparkle.ts. minute-markers.ts imports it from here.
export { drawSparkle } from './sparkle';

/** The path of the 11-point Canadian maple leaf (centre at 0, 0; approximately 22 × 22 units). Why: each NTP (Network Time Protocol) marker is this leaf. */
const MAPLE_LEAF_PATH = new Path2D(`
  M 0 -11
  L 1.6 -6.8
  L 4.6 -7.5
  L 4.9 -4.2
  L 3.2 -3.7
  L 7.6 -3.9
  L 10.8 -0.6
  L 8.4 1.4
  L 4.3 0.9
  L 6.5 4.0
  L 2.4 4.3
  L 0.8 9.8
  L -0.8 9.8
  L -2.4 4.3
  L -6.5 4.0
  L -4.3 0.9
  L -8.4 1.4
  L -10.8 -0.6
  L -7.6 -3.9
  L -3.2 -3.7
  L -4.9 -4.2
  L -4.6 -7.5
  L -1.6 -6.8
  Z
`);

/**
 * Gives the colour of a leaf: red for an NRC (National Research Council Canada time service) server (amber for `CHU`), blue for another NTP server, grey when chrony is
 * not synchronized or the check was only an HTTP (HyperText Transfer Protocol) Date header (issue #95).
 *
 * Why: a leaf must not look like an NRC atomic-time check when it is not one.
 */
function leafColour(receipt: NtpReceipt, isMcCurdy: boolean): string {
  if (receipt.status !== 'LOCKED') return '#94a3b8';
  if (!receipt.nrc) return '#38bdf8';
  if (isMcCurdy) return '#dc2626';
  return receipt.server.includes('chu') || receipt.serverName.includes('CHU') ? '#f59e0b' : '#ef4444';
}

/**
 * Draws a maple leaf on the timeline at each time receipt, and records each leaf for the hit test.
 *
 * Why: the user sees when the clock got a real time answer, and from where (leafColour).
 */
export function drawNtpDots(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, nowMilliseconds: number): void {
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight, rightEdge } = layout;
  const spanSeconds = view.getActiveSpanSeconds();
  const beta = view.beta || (view.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenominator = view.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(view.timeMode);

  // Clear the list of visible dots for this frame.
  view.visibleNtpDots = [];

  const receipts = ntpService.getRecentReceipts(spanSeconds * 1000);
  if (!receipts || receipts.length === 0) return;

  const dotVertical = Math.round(paddingTop + plotHeight - 14 * pixelRatio);
  const isMcCurdy = document.body.classList.contains('theme-mccurdy') ||
                    document.body.classList.contains('theme-mccurdy-light');

  for (const receipt of receipts) {
    const ageSeconds = (nowMilliseconds - receipt.timestamp) / 1000;
    if (ageSeconds < 0 || ageSeconds > spanSeconds) continue;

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

    const isHovered = (view.hoveredNtpReceipt?.id === receipt.id);

    // Record the dot for the hit test in pointer-input.ts.
    const hitRadius = 16 * pixelRatio;
    const dotRecord: VisibleNtpDot = {
      receipt,
      horizontalPosition: horizontal,
      verticalPosition: dotVertical,
      radius: hitRadius,
      ageSeconds: ageSeconds
    };
    view.visibleNtpDots.push(dotRecord);

    drawing.save();

    // 1. The vertical line of the event (only on hover).
    if (isHovered) {
      drawing.beginPath();
      drawing.setLineDash([3 * pixelRatio, 3 * pixelRatio]);
      drawing.strokeStyle = isMcCurdy ? 'rgba(220, 38, 38, 0.85)' : 'rgba(56, 189, 248, 0.85)';
      drawing.lineWidth = 1.5 * pixelRatio;
      drawing.moveTo(horizontal, paddingTop);
      drawing.lineTo(horizontal, paddingTop + plotHeight);
      drawing.stroke();
      drawing.setLineDash([]);
    }

    // 2. The maple leaf (no sparkles, no rings).
    drawing.save();
    drawing.translate(horizontal, dotVertical);
    const leafScale = (isHovered ? 0.85 : 0.65) * pixelRatio;
    drawing.scale(leafScale, leafScale);

    const leafFill = isHovered ? '#f87171' : leafColour(receipt, isMcCurdy);
    drawing.fillStyle = leafFill;
    drawing.fill(MAPLE_LEAF_PATH);

    if (isHovered) {
      drawing.strokeStyle = '#ffffff';
      drawing.lineWidth = 1.2 / leafScale;
      drawing.stroke(MAPLE_LEAF_PATH);
    }
    drawing.restore();

    // 3. The badge with the details (only on hover).
    if (isHovered) {
      drawing.font = `bold ${Math.round(10.5 * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
      drawing.textAlign = 'center';
      drawing.textBaseline = 'bottom';

      const off = receipt.offsetMilliseconds;
      const kind = receipt.syncSource === 'http-date' ? 'HTTP DATE' : receipt.nrc ? 'NRC NTP' : 'NTP';
      const offText = off === null ? '' : ` (${off >= 0 ? '+' : ''}${off.toFixed(2)}ms)`;
      const badgeText = `${kind} ${receipt.status} · ${receipt.server}${offText}`;
      const textMetrics = drawing.measureText(badgeText);
      const backgroundWidth = textMetrics.width + 12 * pixelRatio;
      const backgroundHeight = 18 * pixelRatio;
      const backgroundHorizontal = Math.max(paddingLeft + backgroundWidth / 2, Math.min(rightEdge - backgroundWidth / 2, horizontal));
      const backgroundVertical = dotVertical - 14 * pixelRatio;

      drawing.fillStyle = isMcCurdy ? 'rgba(254, 252, 243, 0.96)' : 'rgba(15, 23, 42, 0.95)';
      drawing.strokeStyle = '#38bdf8';
      drawing.lineWidth = 1 * pixelRatio;
      drawing.beginPath();
      drawing.roundRect(backgroundHorizontal - backgroundWidth / 2, backgroundVertical - backgroundHeight, backgroundWidth, backgroundHeight, 4 * pixelRatio);
      drawing.fill();
      drawing.stroke();

      drawing.fillStyle = isMcCurdy ? '#0f172a' : '#38bdf8';
      drawing.fillText(badgeText, backgroundHorizontal, backgroundVertical - 4 * pixelRatio);
    }

    drawing.restore();
  }
}
