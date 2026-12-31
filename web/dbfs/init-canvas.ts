/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The construction of the scope's DOM (Document Object Model): the VU (Volume Unit) module, the SCALE and LOUDNESS frames, the canvases, and the
 * connection of each control and input.
 *
 * Why: the DbfsView class holds only the state. This file builds the page once. Used by: dbfs-view.ts (initialiseCanvas).
 */
import type { DbfsView } from '../dbfs-view';
import { DBFS_TEMPLATE } from './template';
import { panelHtml, vuSize, installKnobDefs, type Panel } from '../../../src/modules/insert-rack';

/** The width of the VU module at the left of the SCALE: the vertical VU of the M466M / M467. Why: vuSize gives the meter's size from it. */
const VU_WIDTH = 40.64;
const [VU_DRAWING_WIDTH, VU_DRAWING_HEIGHT] = vuSize(VU_WIDTH);
/**
 * The panel of the VU module: two vertical meters, LEFT and RIGHT, side by side in one module.
 *
 * Why: the user asked for it (user, 2026-12-06: "I would like this ... to be 2 vertical meters", "Left and Right",
 * "1 module wide").
 */
const DBFS_VU_PANEL: Panel = { width: VU_WIDTH, top: 128, bottom: 8, items: [
  { kind: 'vu', at: [VU_WIDTH / 4, 68], width: VU_DRAWING_WIDTH, height: VU_DRAWING_HEIGHT, meter: 'vu_l' },
  { kind: 'vu', at: [(VU_WIDTH * 3) / 4, 68], width: VU_DRAWING_WIDTH, height: VU_DRAWING_HEIGHT, meter: 'vu_r' },
] };
import { queryHudElements, bindHudTraceToggles, bindDrawerTraceToggles } from './hud-toggles';
import { bindCaptureControls } from './capture-controls';
import { bindDisplayOptions } from './display-options';
import { bindPointerInput } from './pointer-input';
import { bindHudDrag } from './hud-drag';
import { captions } from '../../../src/app/captions-feed';
import { watermarkFeed } from '../../../src/app/watermark-feed';
import { mosFeed } from '../../../src/app/mos-feed';
import { programme } from '../programme';

/**
 * Builds the scope's DOM, keeps its elements, and connects each control and input.
 *
 * Why: the constructor of DbfsView calls it once.
 */
export function initialiseCanvas(view: DbfsView): void {
  if (!view.container) return;
  const container = view.container;
  installKnobDefs();
  // Three modules: VU, SCALE and LOUDNESS (user, 2026-12-06: "the loudness analyzer should be modular now", "scale is
  // a module", "and the rest is one big modules", "SCALE and to the left of it a vertical VU meter"). The scope's one
  // canvas is below SCALE and LOUDNESS, and their frames are on top of it (dbfs-modules.css). All three are the M437:
  // the model number is top right (the SCALE is too narrow for it), the name at the foot.
  container.innerHTML = `<section class="wbs-mod ir-mod dbfs-vu-mod" aria-label="VU">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M437</span></div>
      <div class="wbs-mod-grp ir-panel-grp">${panelHtml({ id: 'DBFSVU' }, DBFS_VU_PANEL, {})}</div>
      <div class="dbfs-dr" hidden><span class="dbfs-dr-name">DR</span><button type="button" class="wbs-key dbfs-dr-key" data-dr="1" title="DR up 1 dB (Shift: 6 dB)">▲</button><b class="dbfs-dr-val">--</b><button type="button" class="wbs-key dbfs-dr-key" data-dr="-1" title="DR down 1 dB (Shift: 6 dB)">▼</button></div>
      <div class="wbs-mod-does">VU</div>
    </section>${DBFS_TEMPLATE}`;
  const wrap = container.querySelector('.dbfs-canvas-wrapper');
  wrap?.insertAdjacentHTML('beforeend', `<div class="dbfs-mods" aria-hidden="true">
      <div class="dbfs-frame dbfs-frame-scale"><div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M437</span></div><div class="dbfs-foot"><i class="wbs-screw"></i><span>SCALE</span></div></div>
      <div class="dbfs-frame dbfs-frame-graph"><div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M437</span></div><div class="dbfs-foot"><i class="wbs-screw"></i><span>LOUDNESS · ITU-R BS.1770</span></div></div>
    </div>`);
  view.vuNeedles = [...container.querySelectorAll('.dbfs-vu-mod .ir-vu-needle')];
  wireDr(container);

  view.canvas = container.querySelector('#dbfsCanvas');
  if (view.canvas) view.context = view.canvas.getContext('2d', { alpha: true });
  view.graphCanvas = document.createElement('canvas');
  view.graphContext = view.graphCanvas.getContext('2d', { alpha: true });
  view.graphDirty = true;
  view.renderFrameCount = 0;

  // Keep the HUD elements and connect the HUD's trace checkboxes.
  queryHudElements(view, container);
  bindHudTraceToggles(view);

  // Connect the drawer's capture controls.
  bindCaptureControls(view);

  // Connect the display options and the drawer's trace checkboxes.
  bindDisplayOptions(view);
  bindDrawerTraceToggles(view);

  // Connect the cursor, the hover readout, the zoom on the lime line and the cards.
  const wrapper = container.querySelector<HTMLElement>('.dbfs-canvas-wrapper');
  if (wrapper) {
    bindPointerInput(view, wrapper);
    bindHudDrag(view, container);
    // The NTP (Network Time Protocol) receipt and watermark cards load and place themselves on the first hover or click (scope-cards.ts).
    watermarkFeed.start(wrapper);
    mosFeed.start(wrapper);
    captions.watch(wrapper);
    programme.watch(wrapper);
  }

  // Measure now only without a ResizeObserver. Why: at launch this getBoundingClientRect forced the first layout of the
  // whole page inside the build (XTM.WBSps.ca#46: 338-373 milliseconds self time in handleResize, perf-launch). The observer
  // below reports the wrapper's size after the first layout, before the first paint; renderFrame draws nothing until then.
  if (!window.ResizeObserver) view.handleResize();
  // Only the window's own resizes and zooms. The ResizeObserver below sees a change of the scope's box. The resize
  // event that the view switch sends is ignored, because it measured the scope at each switch (XTM (Ward-Beck XTM console)#66).
  window.addEventListener('resize', (domEvent) => { if (domEvent.isTrusted) view.handleResize(); });
  if (window.ResizeObserver) {
    // Watch the canvas wrapper and take its size from the observer's entry. Why: a getBoundingClientRect here forced
    // the page's layout while other views changed it (XTM.WBSps.ca#98: 0.76 s self time in handleResize).
    const box = view.canvas?.parentElement ?? view.container;
    view.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1]?.contentRect;
      view.handleResize(box === view.canvas?.parentElement && entry ? { width: entry.width, height: entry.height } : undefined);
    });
    view.resizeObserver.observe(box);
  }

  // Set the HUD's dock state.
  view.setDocked(view.isDocked);
}

/** The meter's model, as the page shares it (src/app.ts window.xtmModel): its sensitivity is the DR. */
type DrModel = { power: boolean; getActiveReferenceLevel(): number; setSensitivityDecibels(decibels: number): void };
const drModel = (): DrModel | undefined => (window as { xtmModel?: DrModel }).xtmModel;

/**
 * DR ▲ / ▼ on the VU module: the meter's sensitivity (the DR, −50 … +30 decibels) a decibels a press (Shift: 6 decibels), with its value
 * between the keys. Shown where no DR knob is: in the APK (APK.audio (the two-rack APK.audio layout and site)) look (it has none), and when the meter is not on the screen
 * (the bucket alone: a pop-out, the bucket full screen). Why: user, 2026-12-19: "this needs an up down button", "to
 * adjust the DR in APK mode", "and when in a bucket alone".
 */
function wireDr(container: Element): void {
  const box = container.querySelector<HTMLElement>('.dbfs-dr');
  if (!box) return;
  const valueElement = box.querySelector<HTMLElement>('.dbfs-dr-val')!;
  const show = () => {
    const meter = document.getElementById('visualizerStage');
    const alone = !meter || meter.getBoundingClientRect().height < 4;
    const on = document.body.classList.contains('theme-apk') || alone;
    if (box.hidden === on) box.hidden = !on;
    const model = drModel();
    if (on && model) { const text = `${model.getActiveReferenceLevel() > 0 ? '+' : ''}${Math.round(model.getActiveReferenceLevel())}`; if (valueElement.textContent !== text) valueElement.textContent = text; }
  };
  box.addEventListener('click', (domEvent) => {
    const key = (domEvent.target as Element).closest<HTMLElement>('[data-dr]');
    const model = drModel();
    if (!key || !model?.power) return;
    domEvent.stopPropagation();
    const step = +key.dataset.dr! * ((domEvent as MouseEvent).shiftKey ? 6 : 1);
    model.setSensitivityDecibels(Math.max(-50, Math.min(30, model.getActiveReferenceLevel() + step)));
    show();
  });
  // the look, the layout and the DR from elsewhere (the knob, AUTO RANGE) change without telling: a look each second
  show();
  setInterval(() => { if (box.isConnected) show(); }, 1000);
}
