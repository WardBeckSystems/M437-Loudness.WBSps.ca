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

/** The path of the 11-point Canadian maple leaf (centre at 0, 0; approx. 22 × 22 units). Why: each NTP marker is this leaf. */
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
 * Gives the colour of a leaf: red for an NRC server (amber for CHU), blue for another NTP server, grey when chrony is
 * not synchronized or the check was only an HTTP Date header (issue #95).
 *
 * Why: a leaf must not look like an NRC atomic-time check when it is not one.
 */
function leafColour(r: NtpReceipt, isMcCurdy: boolean): string {
  if (r.status !== 'LOCKED') return '#94a3b8';
  if (!r.nrc) return '#38bdf8';
  if (isMcCurdy) return '#dc2626';
  return r.server.includes('chu') || r.serverName.includes('CHU') ? '#f59e0b' : '#ef4444';
}

/**
 * Draws a maple leaf on the timeline at each time receipt, and records each leaf for the hit test.
 *
 * Why: the user sees when the clock got a real time answer, and from where (leafColour).
 */
export function drawNtpDots(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, nowMs: number): void {
  const { dpr, padL, padT, plotW, plotH, maxX } = L;
  const capSec = v.getActiveSpanSeconds();
  const beta = v.beta || (v.timeMode === 'super_log' ? 60 : 15);
  const logBetaDenom = v.logBetaDenominator || Math.log(1 + beta);
  const warped = isWarpedMode(v.timeMode);

  // Clear the list of visible dots for this frame.
  v.visibleNtpDots = [];

  const receipts = ntpService.getRecentReceipts(capSec * 1000);
  if (!receipts || receipts.length === 0) return;

  const dotY = Math.round(padT + plotH - 14 * dpr);
  const isMcCurdy = document.body.classList.contains('theme-mccurdy') ||
                    document.body.classList.contains('theme-mccurdy-light');

  for (const receipt of receipts) {
    const ageSec = (nowMs - receipt.timestamp) / 1000;
    if (ageSec < 0 || ageSec > capSec) continue;

    // Calculate the x position for the time scale of the scope.
    const tau = Math.max(0, Math.min(1, ageSec / capSec));
    let x: number;
    if (!warped) {
      x = Math.round(padL + plotW * (1 - tau));
    } else {
      const u = tau <= 0.00001 ? 0 : Math.log(1 + beta * tau) / logBetaDenom;
      x = Math.round(padL + plotW * (1 - u));
    }

    if (x < padL || x > maxX) continue;

    const isHovered = (v.hoveredNtpReceipt?.id === receipt.id);

    // Record the dot for the hit test in pointer-input.ts.
    const hitRadius = 16 * dpr;
    const dotRecord: VisibleNtpDot = {
      receipt,
      x,
      y: dotY,
      radius: hitRadius,
      ageSec
    };
    v.visibleNtpDots.push(dotRecord);

    ctx.save();

    // 1. The vertical line of the event (only on hover).
    if (isHovered) {
      ctx.beginPath();
      ctx.setLineDash([3 * dpr, 3 * dpr]);
      ctx.strokeStyle = isMcCurdy ? 'rgba(220, 38, 38, 0.85)' : 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. The maple leaf (no sparkles, no rings).
    ctx.save();
    ctx.translate(x, dotY);
    const leafScale = (isHovered ? 0.85 : 0.65) * dpr;
    ctx.scale(leafScale, leafScale);

    const leafFill = isHovered ? '#f87171' : leafColour(receipt, isMcCurdy);
    ctx.fillStyle = leafFill;
    ctx.fill(MAPLE_LEAF_PATH);

    if (isHovered) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2 / leafScale;
      ctx.stroke(MAPLE_LEAF_PATH);
    }
    ctx.restore();

    // 3. The badge with the details (only on hover).
    if (isHovered) {
      ctx.font = `bold ${Math.round(10.5 * dpr)}px ui-monospace, "SF Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      const off = receipt.offsetMs;
      const kind = receipt.syncSource === 'http-date' ? 'HTTP DATE' : receipt.nrc ? 'NRC NTP' : 'NTP';
      const offText = off === null ? '' : ` (${off >= 0 ? '+' : ''}${off.toFixed(2)}ms)`;
      const badgeText = `${kind} ${receipt.status} · ${receipt.server}${offText}`;
      const textMetrics = ctx.measureText(badgeText);
      const bgW = textMetrics.width + 12 * dpr;
      const bgH = 18 * dpr;
      const bgX = Math.max(padL + bgW / 2, Math.min(maxX - bgW / 2, x));
      const bgY = dotY - 14 * dpr;

      ctx.fillStyle = isMcCurdy ? 'rgba(254, 252, 243, 0.96)' : 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.roundRect(bgX - bgW / 2, bgY - bgH, bgW, bgH, 4 * dpr);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isMcCurdy ? '#0f172a' : '#38bdf8';
      ctx.fillText(badgeText, bgX, bgY - 4 * dpr);
    }

    ctx.restore();
  }
}
