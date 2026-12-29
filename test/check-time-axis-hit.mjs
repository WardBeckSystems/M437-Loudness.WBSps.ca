/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that a click on the time labels opens the clock, and a click on the module foot does not (Loudness#2).
 *
 * Why: the hit used old margins (18 / 26 pixels) and was the bottom 32 pixels of the canvas, that is the module foot. This
 * check reads the margins of layout.ts, puts the band of time-axis-band.ts on them, and fails when the band misses the
 * labels or touches the foot. It also fails when pointer-input.ts has its own margins again.
 * Run: node SUB MODULE - Loudness.WBSps.ca/test/check-time-axis-hit.mjs (from the XTM (Ward-Beck XTM console); module-test.mjs runs it).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dbfs = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'dbfs');
const { timeAxisBand, TIME_LABEL_PIXELS, TIME_LABEL_GAP_PIXELS } = await import(join(dbfs, 'time-axis-band.ts'));
const bad = [];

// The margins of layout.ts: paddingTop = (top + (tiny ? 0 : moduleTop)), paddingBottom = (bottom + (tiny ? 0 : foot)).
const layout = readFileSync(join(dbfs, 'layout.ts'), 'utf8');
const topMatch = layout.match(/paddingTop\s*=\s*\((\d+)\s*\+\s*\(tiny \? 0 : (\d+)\)\)/);
const bottomMatch = layout.match(/paddingBottom\s*=\s*\((\d+)\s*\+\s*\(tiny \? 0 : (\d+)\)\)/);
if (!topMatch || !bottomMatch) bad.push('layout.ts paddingTop / paddingBottom have a new form: update this check');
else {
  const [top, moduleTop] = [Number(topMatch[1]), Number(topMatch[2])];
  const [bottom, foot] = [Number(bottomMatch[1]), Number(bottomMatch[2])];
  for (const tiny of [false, true]) {
    for (const pixelRatio of [1, 2]) {
      for (const styleHeight of [200, 300, 600]) {
        const height = styleHeight * pixelRatio;
        const paddingTop = (top + (tiny ? 0 : moduleTop)) * pixelRatio;
        const paddingBottom = (bottom + (tiny ? 0 : foot)) * pixelRatio;
        const plotHeight = Math.max(10, height - paddingTop - paddingBottom);
        const axisVertical = paddingTop + plotHeight;
        const band = timeAxisBand(paddingTop, plotHeight, pixelRatio);
        const labelTop = axisVertical + TIME_LABEL_GAP_PIXELS * pixelRatio;
        const labelBottom = labelTop + TIME_LABEL_PIXELS * pixelRatio;
        const at = `tiny=${tiny} pixelRatio=${pixelRatio} h=${styleHeight}`;
        if (band.top > axisVertical) bad.push(`${at}: the band starts below the axis`);
        if (band.bottom < labelBottom) bad.push(`${at}: the band ends above the bottom of the labels`);
        if (!tiny && band.bottom > height - foot * pixelRatio) bad.push(`${at}: the band touches the module foot`);
        if (band.bottom > height) bad.push(`${at}: the band is below the canvas`);
      }
    }
  }
}

const pointer = readFileSync(join(dbfs, 'pointer-input.ts'), 'utf8');
const hit = pointer.slice(pointer.indexOf('function timeAxisHit'), pointer.indexOf('function ntpDotHit'));
if (!/computeLayout\(view\)/.test(hit) || !/timeAxisBand\(/.test(hit)) bad.push('pointer-input.ts timeAxisHit does not use computeLayout and timeAxisBand');
if (/\d+\s*\*\s*pixelRatio/.test(hit.replace(/\(domEvent\.clientY - bounds\.top\) \* pixelRatio/, ''))) bad.push('pointer-input.ts timeAxisHit has its own margins');
const axis = readFileSync(join(dbfs, 'time-axis.ts'), 'utf8');
if (!/TIME_LABEL_GAP_PIXELS \* pixelRatio/.test(axis) || !/TIME_LABEL_PIXELS \* pixelRatio/.test(axis)) bad.push('time-axis.ts does not draw with the band numbers');

if (bad.length) { console.error(`FAILED: ${bad.join('; ')}`); process.exit(1); }
console.log('time axis hit: on the labels, clear of the module foot (normal and tiny phone, pixelRatio 1 and 2)');
