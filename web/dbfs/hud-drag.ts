/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drag of the HUD card by its header, in the canvas wrapper.
 *
 * Why: the HUD can hide a part of the graph, so the user moves it. Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';

/** Lets a pointer or a finger drag the HUD by its header, kept in the wrapper. Why: initialiseCanvas calls it once. */
export function bindHudDrag(view: DbfsView, container: HTMLElement): void {
  const hudHeader = container.querySelector('.hud-header');
  if (!(hudHeader && view.wrapper && view.hudElement)) return;
  const hudElement = view.hudElement;
  const wrapperElement = view.wrapper;
  let isDragging = false;
  let startHorizontal = 0, startVertical = 0;
  let initialLeft = 0, initialTop = 0;

  hudHeader.addEventListener('pointerdown', (domEvent: any) => {
    if (domEvent.target.closest('button') || domEvent.target.closest('input')) return;
    isDragging = true;
    startHorizontal = domEvent.clientX;
    startVertical = domEvent.clientY;
    const bounds = hudElement.getBoundingClientRect();
    const wrapperBounds = wrapperElement.getBoundingClientRect();
    initialLeft = bounds.left - wrapperBounds.left;
    initialTop = bounds.top - wrapperBounds.top;
    try { hudHeader.setPointerCapture(domEvent.pointerId); } catch (_) {}
    domEvent.preventDefault();
  });

  hudHeader.addEventListener('pointermove', (domEvent: any) => {
    if (!isDragging) return;
    const dx = domEvent.clientX - startHorizontal;
    const verticalChange = domEvent.clientY - startVertical;
    const wrapperBounds = wrapperElement.getBoundingClientRect();
    const hudBounds = hudElement.getBoundingClientRect();
    const greatestLeft = Math.max(0, wrapperBounds.width - hudBounds.width);
    const greatestTop = Math.max(0, wrapperBounds.height - hudBounds.height);

    const newLeft = Math.max(0, Math.min(greatestLeft, initialLeft + dx));
    const newTop = Math.max(0, Math.min(greatestTop, initialTop + verticalChange));

    hudElement.style.left = `${newLeft}px`;
    hudElement.style.top = `${newTop}px`;
    hudElement.style.right = 'auto';
  });

  const stopDrag = (domEvent: any) => {
    if (isDragging) {
      isDragging = false;
      try { hudHeader.releasePointerCapture(domEvent.pointerId); } catch (_) {}
    }
  };
  hudHeader.addEventListener('pointerup', stopDrag);
  hudHeader.addEventListener('pointercancel', stopDrag);
}
