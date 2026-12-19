/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * ON THE CHART: what the loudness chart draws besides the traces, each a row of the HUD with its checkbox and its value
 * (user, 2026-12-19: "options should include the dialnorm and the labesl and the input name as a new row and etc etc").
 *
 * - The label's parts: INPUT NAME (what the meters read), PROGRAMME (PROGRAMME or FULL MIX and its loudness), DIALNORM
 *   (DN), DOWNMIX (DMX, a 5.1 flow's stereo downmix). With every part off the label goes.
 * - The marks: the dialnorm's dashed line, the PROGRAMME trace, the band where someone spoke.
 * - Kept in localStorage (xtm.loudness.marks: the parts turned off).
 *
 * Used by: template.ts (the rows), hud-toggles.ts (binds them), programme-marks.ts (asks and fills the values).
 */

export type MarkPart = 'name' | 'reading' | 'dn' | 'dmx' | 'line' | 'trace' | 'speech';

/** Each part: its key, its row's name, its tooltip. */
export const MARK_PARTS: [MarkPart, string, string][] = [
  ['name', 'INPUT NAME:', 'The name of what the meters read, on the label'],
  ['reading', 'PROGRAMME:', 'PROGRAMME (or FULL MIX) and its loudness, on the label'],
  ['dn', 'DIALNORM:', 'DN, the dialnorm, on the label'],
  ['dmx', 'DOWNMIX:', "DMX, a 5.1 flow's stereo downmix (louder + / softer −), on the label"],
  ['line', 'DN LINE:', 'The dashed line at −dialnorm: green agrees with PROGRAMME, red not, grey before a reading'],
  ['trace', 'PROG TRACE:', 'The PROGRAMME trace, its value each second'],
  ['speech', 'SPEECH:', 'The band along the foot where someone spoke'],
];

const KEY = 'xtm.loudness.marks';
let off = new Set<MarkPart>();
try { off = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as MarkPart[]); } catch { /* storage blocked */ }

/** True while a part is drawn. */
export const markOn = (p: MarkPart): boolean => !off.has(p);

/** The HUD rows of ON THE CHART. */
export const markRowsHtml = (): string => `<div class="hud-divider"></div>
              <div class="hud-section hud-marks">
                <div class="hud-sec-title">ON THE CHART</div>
                ${MARK_PARTS.map(([k, name, title]) => `<div class="hud-row" id="hudRowMark_${k}">
                  <label class="hud-toggle-label" title="${title}">
                    <input type="checkbox" class="hud-chk hud-chk-mark" id="hudChkMark_${k}">
                    <span class="hud-label-mark">${name}</span>
                  </label>
                  <span class="hud-val-mark" id="hudMark_${k}">--</span>
                </div>`).join('')}
              </div>`;

/** Binds the rows' checkboxes in `container`. */
export function bindMarkParts(container: HTMLElement): void {
  for (const [k] of MARK_PARTS) {
    const chk = container.querySelector<HTMLInputElement>(`#hudChkMark_${k}`);
    const row = container.querySelector<HTMLElement>(`#hudRowMark_${k}`);
    if (!chk) continue;
    chk.checked = markOn(k);
    row?.classList.toggle('trace-off', !chk.checked);
    chk.addEventListener('change', () => {
      if (chk.checked) off.delete(k); else off.add(k);
      row?.classList.toggle('trace-off', !chk.checked);
      try { localStorage.setItem(KEY, JSON.stringify([...off])); } catch { /* storage blocked */ }
    });
  }
}

const shown = new Map<MarkPart, string>();
/** Writes a part's value in its row (only when it changed). */
export function showMark(p: MarkPart, text: string): void {
  if (shown.get(p) === text) return;
  const el = document.getElementById(`hudMark_${p}`);
  if (!el) return;
  shown.set(p, text);
  el.textContent = text;
}
