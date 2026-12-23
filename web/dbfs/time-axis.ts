/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lower time axis: the ticks and the time-of-day labels. Only the linear mode has vertical grid lines.
 *
 * Why: the axis is one drawing step of the graph layer. Used by: graph.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { timeModeDescription, isWarpedMode, formatTimeOfDay } from './time-modes';
import { TIME_LABEL_PIXELS, TIME_LABEL_GAP_PIXELS } from './time-axis-band';

/** Draws the time axis of the current time scale. Why: drawGraph draws it under the traces. */
export function drawTimeAxis(view: DbfsView, drawing: CanvasRenderingContext2D, layout: ScopeLayout, spanSeconds: number, beta: number, logBetaDenominator: number): void {
  const { pixelRatio, paddingLeft, paddingTop, plotWidth, plotHeight } = layout;
  drawing.font = `${Math.round(TIME_LABEL_PIXELS * pixelRatio)}px ui-monospace, "SF Mono", monospace`;
  drawing.textAlign = 'right';
  drawing.textBaseline = 'middle';

  drawing.textAlign = 'center';
  drawing.textBaseline = 'top';
  drawing.fillStyle = view.PAL.textMuted;
  drawing.strokeStyle = view.PAL.gridTime;
  drawing.lineWidth = 1 * pixelRatio;

  // Requirement 56: the log scale also shows the time of day, not "- minutes".
  const timeMode = timeModeDescription(view.timeMode);
  const timeSteps = timeMode.steps(spanSeconds, formatTimeOfDay);
  const warped = isWarpedMode(view.timeMode);

  timeSteps.forEach(step => {
    let horizontal;
    if (!warped) {
      horizontal = Math.round(paddingLeft + plotWidth * (1 - step.seconds / spanSeconds));
    } else {
      const fraction = step.seconds / spanSeconds;
      const warped = step.seconds === 0 ? 0 : Math.log(1 + beta * fraction) / logBetaDenominator;
      horizontal = Math.round(paddingLeft + plotWidth * (1 - warped));
    }

    // Vertical grid lines: only in the linear mode. The log and super_log modes have none.
    if (timeMode.verticalGrid) {
      drawing.beginPath();
      drawing.moveTo(horizontal, paddingTop);
      drawing.lineTo(horizontal, paddingTop + plotHeight);
      drawing.stroke();
    }

    // The tick and the time label on the lower axis.
    drawing.beginPath();
    drawing.moveTo(horizontal, paddingTop + plotHeight);
    drawing.lineTo(horizontal, paddingTop + plotHeight + 4 * pixelRatio);
    drawing.stroke();

    // At ts.sec === 0 (NOW on the timeline), the #btnTimelineNowTime badge shows at this tick.
    // Thus the canvas draws no label there.
    if (step.seconds === 0) {
      return;
    }

    drawing.fillText(step.label, horizontal, paddingTop + plotHeight + TIME_LABEL_GAP_PIXELS * pixelRatio);
  });
}

/**
 * Gives a key of what drawTimeAxis would draw now: the mode, the span and each label.
 *
 * Why: the GPU (Graphics Processing Unit) path draws the axis on a cached layer (gl-traces.ts glUnder) only when the key changes.
 */
export function timeAxisKey(view: DbfsView, spanSeconds: number, beta: number, logBetaDenominator: number): string {
  const steps = timeModeDescription(view.timeMode).steps(spanSeconds, formatTimeOfDay);
  let key = `${view.timeMode}|${spanSeconds}|${beta}|${logBetaDenominator}`;
  for (const step of steps) key += `|${step.seconds}:${step.label}`;
  return key;
}
