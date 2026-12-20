/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pointer input of the canvas: the cursor, the hover readout, the cards of the NTP dots and the watermark marks,
 * and the scroll zoom on the lime line (the −18 dBFS / 0 VU reference).
 *
 * Why: one file owns the canvas's pointer events, so that two handlers do not fight. Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { VisibleNtpDot } from '../../../src/time/ntp-types';
import { CAPTURE_STEPS } from './capture-steps';
import { computeLayout } from './layout';
import { timeAxisBand } from './time-axis-band';
import { withScopeCards } from './scope-cards';
import { watermarkHit, setHoveredWatermark } from './watermark-marks';
import { hoverCaption } from './caption-marks';
import { hoverMosMark } from './mos-marks';
import { mosMarkText } from '../../../src/app/mos-feed';

/** Gives the pointer position in device px, and true when it is max. `tol` CSS px from the lime line. Why: the hover and the scroll zoom use the lime line. */
function limeHit(v: DbfsView, wrapper: HTMLElement, e: any, tol: number): { x: number; y: number; over: boolean } {
  const rect = wrapper.getBoundingClientRect();
  const dpr = v.devicePixelRatio || 1;
  const x = (e.clientX - rect.left) * dpr;
  const y = (e.clientY - rect.top) * dpr;
  const { padL, plotW, limeY } = computeLayout(v); // The plot's own geometry (its margin follows the scale).
  const over = Math.abs(y - limeY) <= tol * dpr && x >= (padL - 40 * dpr) && x <= (padL + plotW + 20 * dpr);
  return { x, y, over };
}

/**
 * Gives true when the pointer is on the band of the time axis labels (for example the label of the current time).
 *
 * Why: a click there opens the clock. The band uses computeLayout and timeAxisBand (the same geometry as
 * time-axis.ts), so that the module foot below the labels does not open the clock, and the tiny-phone layout is
 * also correct.
 */
function timeAxisHit(v: DbfsView, wrapper: HTMLElement, e: any): boolean {
  const rect = wrapper.getBoundingClientRect();
  const dpr = v.devicePixelRatio || 1;
  const y = (e.clientY - rect.top) * dpr;
  const { padT, plotH } = computeLayout(v);
  const band = timeAxisBand(padT, plotH, dpr);
  return y >= band.top && y <= band.bottom;
}

/** Gives the NTP dot below the pointer, or null. Why: a hover shows its receipt, and a click pins it. */
function ntpDotHit(v: DbfsView, x: number, y: number): VisibleNtpDot | null {
  if (!v.visibleNtpDots || v.visibleNtpDots.length === 0) return null;
  for (let i = v.visibleNtpDots.length - 1; i >= 0; i--) {
    const dot = v.visibleNtpDots[i];
    const dist = Math.hypot(x - dot.x, y - dot.y);
    if (dist <= dot.radius) {
      return dot;
    }
  }
  return null;
}

/** Connects the pointer move, click, leave and wheel events of the canvas wrapper. Why: initCanvas calls it once. */
export function bindPointerInput(v: DbfsView, wrapper: HTMLElement): void {
  wrapper.addEventListener('pointermove', (e: any) => {
    const { x, y, over: overLime } = limeHit(v, wrapper, e, 32);
    const hitNtp = ntpDotHit(v, x, y);
    const overTime = timeAxisHit(v, wrapper, e);
    v.hoverHorizontalPosition = x;
    v.hoverVerticalPosition = y;

    if (!v.isDocked && v.hudElement && v.showHoverTelemetry) {
      v.hudElement.style.display = 'block';
    }

    const hitWm = hitNtp ? null : watermarkHit(x, y);
    setHoveredWatermark(hitWm?.d ?? null);
    hoverCaption(hitWm || hitNtp ? null : x, y);
    // a MOS (Media Object Server protocol) event's flag at the foot: its words beside it, and in the tooltip
    const hitMos = hitWm || hitNtp ? null : hoverMosMark(x, y);
    if (hitMos) {
      v.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      wrapper.title = mosMarkText(hitMos);
      withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());
      return;
    }
    if (hitWm) {
      v.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      wrapper.title = '';
      const wrapperRectangle = wrapper.getBoundingClientRect();
      withScopeCards(wrapper, true, (cards) => cards.watermarkCard.show(hitWm.d, e.clientX, e.clientY, wrapperRectangle));
      return;
    }
    withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());

    if (hitNtp) {
      v.hoveredNtpReceipt = hitNtp.receipt;
      v.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      // The card shows the values; the tooltip only says what a click does.
      wrapper.title = `Time receipt: ${hitNtp.receipt.server}. Click to pin it.`;
      const wrapperRectangle = wrapper.getBoundingClientRect();
      withScopeCards(wrapper, true, (cards) => cards.ntpReceiptCard.showReceipt(hitNtp.receipt, e.clientX, e.clientY, wrapperRectangle));
      return;
    } else if (v.hoveredNtpReceipt) {
      v.hoveredNtpReceipt = null;
      withScopeCards(wrapper, false, (cards) => cards.ntpReceiptCard.hideWithDelay(250));
    }

    v.isHoveringLime = overLime;
    if (overLime) {
      wrapper.style.cursor = 'ns-resize';
      wrapper.title = '';
    } else if (overTime) {
      wrapper.style.cursor = 'pointer';
      wrapper.title = 'Click current time to open Master Studio Clock';
    } else {
      wrapper.style.cursor = 'crosshair';
      wrapper.title = '';
    }
  });

  wrapper.addEventListener('click', (e: any) => {
    const rect = wrapper.getBoundingClientRect();
    const dpr = v.devicePixelRatio || 1;
    const x = (e.clientX - rect.left) * dpr;
    const y = (e.clientY - rect.top) * dpr;
    const hitNtp = ntpDotHit(v, x, y);
    if (hitNtp) {
      withScopeCards(wrapper, true, (cards) => cards.ntpReceiptCard.togglePin(hitNtp.receipt, e.clientX, e.clientY, rect));
      return;
    }
    const hitWm = watermarkHit(x, y);
    if (hitWm) {
      withScopeCards(wrapper, true, (cards) => cards.watermarkCard.togglePin(hitWm.d, e.clientX, e.clientY, rect));
      return;
    }

    if (timeAxisHit(v, wrapper, e)) {
      window.dispatchEvent(new CustomEvent('xtm:open-clock'));
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    v.hoverHorizontalPosition = null;
    v.hoverVerticalPosition = null;
    v.isHoveringLime = false;
    v.hoveredNtpReceipt = null;
    withScopeCards(wrapper, false, (cards) => cards.ntpReceiptCard.hideWithDelay(250));
    setHoveredWatermark(null);
    hoverCaption(null, 0);
    hoverMosMark(null, 0);
    withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());
    wrapper.style.cursor = 'default';
    if (!v.isDocked && v.hudElement) {
      v.hudElement.style.display = '';
    }
  });

  // The scroll wheel on the lime line zooms the time scale in and out.
  wrapper.addEventListener('wheel', (e: any) => {
    const { over: overLime } = limeHit(v, wrapper, e, 35);
    if (!overLime) return;
    e.preventDefault();
    e.stopPropagation();

    const curIdx = v.secondsToSlider(v.captureLength);
    let nextIdx = curIdx;

    if (e.deltaY < 0) {
      // Scroll up: zoom in (a shorter time).
      nextIdx = Math.max(0, curIdx - 1);
    } else if (e.deltaY > 0) {
      // Scroll down: zoom out (a longer time).
      nextIdx = Math.min(CAPTURE_STEPS.length - 1, curIdx + 1);
    }

    if (nextIdx !== curIdx) {
      v.captureLength = CAPTURE_STEPS[nextIdx].sec;
      v.zoomFeedbackTime = performance.now();
      v.zoomFeedbackText = `ZOOM: ${v.formatDuration(v.captureLength)}`;

      const slider = document.getElementById('scopeLengthSlider') as HTMLInputElement | null;
      const valBadge = document.getElementById('scopeLengthVal') as HTMLElement | null;
      if (slider) slider.value = String(nextIdx);
      if (valBadge) valBadge.textContent = v.formatDuration(v.captureLength);
    }
  }, { passive: false });
}
