/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pointer input of the canvas: the cursor, the hover readout, the cards of the NTP (Network Time Protocol) dots and the watermark marks,
 * and the scroll zoom on the lime line (the −18 dBFS / 0 VU (Volume Unit) reference).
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

/** Gives the pointer position in device pixels, and true when it is maximum. `tol` CSS (Cascading Style Sheets) pixels from the lime line. Why: the hover and the scroll zoom use the lime line. */
function limeHit(view: DbfsView, wrapper: HTMLElement, domEvent: any, tolerance: number): { horizontal: number; vertical: number; over: boolean } {
  const bounds = wrapper.getBoundingClientRect();
  const pixelRatio = view.devicePixelRatio || 1;
  const horizontal = (domEvent.clientX - bounds.left) * pixelRatio;
  const vertical = (domEvent.clientY - bounds.top) * pixelRatio;
  const { paddingLeft, plotWidth, limeVertical } = computeLayout(view); // The plot's own geometry (its margin follows the scale).
  const over = Math.abs(vertical - limeVertical) <= tolerance * pixelRatio && horizontal >= (paddingLeft - 40 * pixelRatio) && horizontal <= (paddingLeft + plotWidth + 20 * pixelRatio);
  return { horizontal, vertical, over };
}

/**
 * Gives true when the pointer is on the band of the time axis labels (for example the label of the current time).
 *
 * Why: a click there opens the clock. The band uses computeLayout and timeAxisBand (the same geometry as
 * time-axis.ts), so that the module foot below the labels does not open the clock, and the tiny-phone layout is
 * also correct.
 */
function timeAxisHit(view: DbfsView, wrapper: HTMLElement, domEvent: any): boolean {
  const bounds = wrapper.getBoundingClientRect();
  const pixelRatio = view.devicePixelRatio || 1;
  const vertical = (domEvent.clientY - bounds.top) * pixelRatio;
  const { paddingTop, plotHeight } = computeLayout(view);
  const band = timeAxisBand(paddingTop, plotHeight, pixelRatio);
  return vertical >= band.top && vertical <= band.bottom;
}

/** Gives the NTP dot below the pointer, or null. Why: a hover shows its receipt, and a click pins it. */
function ntpDotHit(view: DbfsView, horizontal: number, vertical: number): VisibleNtpDot | null {
  if (!view.visibleNtpDots || view.visibleNtpDots.length === 0) return null;
  for (let index = view.visibleNtpDots.length - 1; index >= 0; index--) {
    const dot = view.visibleNtpDots[index];
    const distance = Math.hypot(horizontal - dot.horizontalPosition, vertical - dot.verticalPosition);
    if (distance <= dot.radius) {
      return dot;
    }
  }
  return null;
}

/** Connects the pointer move, click, leave and wheel events of the canvas wrapper. Why: initialiseCanvas calls it once. */
export function bindPointerInput(view: DbfsView, wrapper: HTMLElement): void {
  wrapper.addEventListener('pointermove', (domEvent: any) => {
    const { horizontal, vertical, over: overLime } = limeHit(view, wrapper, domEvent, 32);
    const hitNtp = ntpDotHit(view, horizontal, vertical);
    const overTime = timeAxisHit(view, wrapper, domEvent);
    view.hoverHorizontalPosition = horizontal;
    view.hoverVerticalPosition = vertical;

    if (!view.isDocked && view.hudElement && view.showHoverTelemetry) {
      view.hudElement.style.display = 'block';
    }

    const hitWm = hitNtp ? null : watermarkHit(horizontal, vertical);
    setHoveredWatermark(hitWm?.detection ?? null);
    hoverCaption(hitWm || hitNtp ? null : horizontal, vertical);
    // a MOS (Media Object Server protocol) event's flag at the foot: its words beside it, and in the tooltip
    const hitMos = hitWm || hitNtp ? null : hoverMosMark(horizontal, vertical);
    if (hitMos) {
      view.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      wrapper.title = mosMarkText(hitMos);
      withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());
      return;
    }
    if (hitWm) {
      view.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      wrapper.title = '';
      const wrapperRectangle = wrapper.getBoundingClientRect();
      withScopeCards(wrapper, true, (cards) => cards.watermarkCard.show(hitWm.detection, domEvent.clientX, domEvent.clientY, wrapperRectangle));
      return;
    }
    withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());

    if (hitNtp) {
      view.hoveredNtpReceipt = hitNtp.receipt;
      view.isHoveringLime = false;
      wrapper.style.cursor = 'pointer';
      // The card shows the values; the tooltip only says what a click does.
      wrapper.title = `Time receipt: ${hitNtp.receipt.server}. Click to pin it.`;
      const wrapperRectangle = wrapper.getBoundingClientRect();
      withScopeCards(wrapper, true, (cards) => cards.ntpReceiptCard.showReceipt(hitNtp.receipt, domEvent.clientX, domEvent.clientY, wrapperRectangle));
      return;
    } else if (view.hoveredNtpReceipt) {
      view.hoveredNtpReceipt = null;
      withScopeCards(wrapper, false, (cards) => cards.ntpReceiptCard.hideWithDelay(250));
    }

    view.isHoveringLime = overLime;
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

  wrapper.addEventListener('click', (domEvent: any) => {
    const bounds = wrapper.getBoundingClientRect();
    const pixelRatio = view.devicePixelRatio || 1;
    const horizontal = (domEvent.clientX - bounds.left) * pixelRatio;
    const vertical = (domEvent.clientY - bounds.top) * pixelRatio;
    const hitNtp = ntpDotHit(view, horizontal, vertical);
    if (hitNtp) {
      withScopeCards(wrapper, true, (cards) => cards.ntpReceiptCard.togglePin(hitNtp.receipt, domEvent.clientX, domEvent.clientY, bounds));
      return;
    }
    const hitWm = watermarkHit(horizontal, vertical);
    if (hitWm) {
      withScopeCards(wrapper, true, (cards) => cards.watermarkCard.togglePin(hitWm.detection, domEvent.clientX, domEvent.clientY, bounds));
      return;
    }

    if (timeAxisHit(view, wrapper, domEvent)) {
      window.dispatchEvent(new CustomEvent('xtm:open-clock'));
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    view.hoverHorizontalPosition = null;
    view.hoverVerticalPosition = null;
    view.isHoveringLime = false;
    view.hoveredNtpReceipt = null;
    withScopeCards(wrapper, false, (cards) => cards.ntpReceiptCard.hideWithDelay(250));
    setHoveredWatermark(null);
    hoverCaption(null, 0);
    hoverMosMark(null, 0);
    withScopeCards(wrapper, false, (cards) => cards.watermarkCard.hideLater());
    wrapper.style.cursor = 'default';
    if (!view.isDocked && view.hudElement) {
      view.hudElement.style.display = '';
    }
  });

  // The scroll wheel on the lime line zooms the time scale in and out.
  wrapper.addEventListener('wheel', (domEvent: any) => {
    const { over: overLime } = limeHit(view, wrapper, domEvent, 35);
    if (!overLime) return;
    domEvent.preventDefault();
    domEvent.stopPropagation();

    const currentIndex = view.secondsToSlider(view.captureLength);
    let nextIndex = currentIndex;

    if (domEvent.deltaY < 0) {
      // Scroll up: zoom in (a shorter time).
      nextIndex = Math.max(0, currentIndex - 1);
    } else if (domEvent.deltaY > 0) {
      // Scroll down: zoom out (a longer time).
      nextIndex = Math.min(CAPTURE_STEPS.length - 1, currentIndex + 1);
    }

    if (nextIndex !== currentIndex) {
      view.captureLength = CAPTURE_STEPS[nextIndex].sec;
      view.zoomFeedbackTime = performance.now();
      view.zoomFeedbackText = `ZOOM: ${view.formatDuration(view.captureLength)}`;

      const slider = document.getElementById('scopeLengthSlider') as HTMLInputElement | null;
      const valueBadge = document.getElementById('scopeLengthVal') as HTMLElement | null;
      if (slider) slider.value = String(nextIndex);
      if (valueBadge) valueBadge.textContent = view.formatDuration(view.captureLength);
    }
  }, { passive: false });
}
