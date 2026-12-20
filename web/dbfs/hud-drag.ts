/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drag of the HUD card by its header, in the canvas wrapper.
 *
 * Why: the HUD can hide a part of the graph, so the user moves it. Used by: init-canvas.ts.
 */
import type { DbfsView } from '../dbfs-view';

/** Lets a pointer or a finger drag the HUD by its header, kept in the wrapper. Why: initCanvas calls it once. */
export function bindHudDrag(v: DbfsView, container: HTMLElement): void {
  const hudHeader = container.querySelector('.hud-header');
  if (!(hudHeader && v.wrapper && v.hudElement)) return;
  const hudEl = v.hudElement;
  const wrapEl = v.wrapper;
  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;

  hudHeader.addEventListener('pointerdown', (e: any) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = hudEl.getBoundingClientRect();
    const wrapRect = wrapEl.getBoundingClientRect();
    initialLeft = rect.left - wrapRect.left;
    initialTop = rect.top - wrapRect.top;
    try { hudHeader.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });

  hudHeader.addEventListener('pointermove', (e: any) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const wrapRect = wrapEl.getBoundingClientRect();
    const hudRect = hudEl.getBoundingClientRect();
    const maxLeft = Math.max(0, wrapRect.width - hudRect.width);
    const maxTop = Math.max(0, wrapRect.height - hudRect.height);

    const newLeft = Math.max(0, Math.min(maxLeft, initialLeft + dx));
    const newTop = Math.max(0, Math.min(maxTop, initialTop + dy));

    hudEl.style.left = `${newLeft}px`;
    hudEl.style.top = `${newTop}px`;
    hudEl.style.right = 'auto';
  });

  const stopDrag = (e: any) => {
    if (isDragging) {
      isDragging = false;
      try { hudHeader.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  };
  hudHeader.addEventListener('pointerup', stopDrag);
  hudHeader.addEventListener('pointercancel', stopDrag);
}
