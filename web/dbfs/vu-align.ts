/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Puts the 0 of the two vertical VU (Volume Unit) meters at the height of 0 VU on the loudness scale.
 *
 * Why: the user asked for it (user, 2026-12-16: "the 0 VU on the vertical VU meters should align vertically with the
 * 0 VU of the loudness meter so the user can see the zero … the rest of the scales won't align, as long as the red
 * line zero is where the DR is positioned. It cannot move outside of the module or into the screws"). The height
 * follows the DR knob (zeroVuDbfs), the same as the orange zone and the red line.
 *
 * This file gives only the height (--vu-zero-y). dbfs-modules.css moves the meters and holds them inside their panel.
 * Used by: render.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { zeroVuDbfs } from './loudness-zone';

/** What the last height was made from, for each scope. Why: the page is measured only when one of them changes. */
const last = new WeakMap<DbfsView, string>();

/**
 * Gives the VU module the height of 0 VU, in pixels from the top of its panel. Why: renderFrame calls it for each frame.
 * It measures and writes in the next frame's callback, and only after a change of the DR, the size or the theme.
 */
export function alignVuZero(view: DbfsView, layout: ScopeLayout): void {
  const canvas = view.canvas;
  const panel = view.container?.querySelector<HTMLElement>('.dbfs-vu-mod .ir-panel-grp');
  if (!canvas || !panel) return;
  const vertical = layout.decibelsToVertical(zeroVuDbfs()) / layout.pixelRatio;
  const key = `${vertical.toFixed(1)}|${layout.width}|${layout.height}|${document.body.className}`;
  if (last.get(view) === key) return;
  last.set(view, key);
  requestAnimationFrame(() => {
    const canvasBounds = canvas.getBoundingClientRect(), panelBounds = panel.getBoundingClientRect();
    if (!canvasBounds.height || !panelBounds.height) { last.delete(view); return; } // Not laid out yet: try again in the next frame.
    const scale = canvasBounds.height / (canvas.clientHeight || canvasBounds.height); // The page can be zoomed.
    panel.style.setProperty('--vu-zero-y', `${(vertical + (canvasBounds.top - panelBounds.top) / scale).toFixed(1)}px`);
  });
}
