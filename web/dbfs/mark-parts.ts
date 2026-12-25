/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * ON THE CHART: what the loudness chart draws besides the traces, each a row of the HUD with its checkbox and its value
 * (user, 2026-12-19: "options should include the dialnorm and the labesl and the input name as a new row and and so on and so on").
 *
 * - The label's parts: INPUT NAME (what the meters read), PROGRAMME (PROGRAMME or FULL MIX and its loudness), DIALNORM
 *   (`DN`), DOWNMIX (DMX (Digital Multiplex lighting control), a 5.1 flow's stereo downmix). With every part off the label goes.
 * - The marks: the dialnorm's dashed line, the PROGRAMME trace, the band where someone spoke (speech, a measurement).
 * - CC: the closed captions on the chart, apart from SPEECH.
 * - Kept in localStorage (xtm.loudness.marks, and .wireframe for that look: the parts turned off).
 *
 * Used by: template.ts (the rows), hud-toggles.ts (binds them), programme-marks.ts (asks and fills the values).
 */

export type MarkPart = 'name' | 'reading' | 'dn' | 'dmx' | 'line' | 'trace' | 'speech' | 'captions';

/** Each part: its key, its row's name, its tooltip. */
export const MARK_PARTS: [MarkPart, string, string][] = [
  ['name', 'INPUT NAME:', 'The name of what the meters read, on the label'],
  ['reading', 'PROGRAMME:', 'PROGRAMME (or FULL MIX) and its loudness, on the label'],
  ['dn', 'DIALNORM:', 'DN, the dialnorm, on the label'],
  ['dmx', 'DOWNMIX:', "DMX, a 5.1 flow's stereo downmix (louder + / softer −), on the label"],
  ['line', 'DN LINE:', 'The dashed line at −dialnorm: green agrees with PROGRAMME, red not, grey before a reading'],
  ['trace', 'PROG TRACE:', 'The PROGRAMME trace, its value each second'],
  ['speech', 'SPEECH:', 'The band along the foot where someone spoke'],
  ['captions', 'CC:', 'The closed captions on the chart (also needs Closed Captions on in the menu)'],
];

const KEY = 'xtm.loudness.marks';
// The wireframe look keeps its own ticks and starts with every part off (user, 2026-12-25: "wireframe default does not
// have these checked"); every other look shares one set and starts with every part on.
const sets = new Map<string, Set<MarkPart>>();
const storageKey = (): string => (document.body.classList.contains('theme-wireframe') ? `${KEY}.wireframe` : KEY);
/** The parts turned off in the look that shows. */
function off(): Set<MarkPart> {
  const key = storageKey();
  let parts = sets.get(key);
  if (!parts) {
    parts = new Set<MarkPart>(key === KEY ? [] : MARK_PARTS.map(([part]) => part));
    try { const saved = localStorage.getItem(key); if (saved) parts = new Set(JSON.parse(saved) as MarkPart[]); } catch { /* storage blocked */ }
    sets.set(key, parts);
  }
  return parts;
}

/** True while a part is drawn. */
export const markOn = (part: MarkPart): boolean => !off().has(part);

/** The HUD rows of ON THE CHART. */
export const markRowsHtml = (): string => `<div class="hud-divider"></div>
              <div class="hud-section hud-marks">
                <div class="hud-sec-title">ON THE CHART</div>
                ${MARK_PARTS.map(([key, name, title]) => `<div class="hud-row" id="hudRowMark_${key}">
                  <label class="hud-toggle-label" title="${title}">
                    <input type="checkbox" class="hud-chk hud-chk-mark" id="hudChkMark_${key}">
                    <span class="hud-label-mark">${name}</span>
                  </label>
                  <span class="hud-val-mark" id="hudMark_${key}">${key === 'captions' ? '' : '--'}</span>
                </div>`).join('')}
              </div>`;

/** Binds the rows' checkboxes in `container`; they follow the look (wireframe has its own ticks). */
export function bindMarkParts(container: HTMLElement): void {
  const paints: (() => void)[] = [];
  for (const [key] of MARK_PARTS) {
    const checkbox = container.querySelector<HTMLInputElement>(`#hudChkMark_${key}`);
    const row = container.querySelector<HTMLElement>(`#hudRowMark_${key}`);
    if (!checkbox) continue;
    const paint = (): void => { checkbox.checked = markOn(key); row?.classList.toggle('trace-off', !checkbox.checked); };
    paints.push(paint);
    paint();
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) off().delete(key); else off().add(key);
      paint();
      try { localStorage.setItem(storageKey(), JSON.stringify([...off()])); } catch { /* storage blocked */ }
    });
  }
  new MutationObserver(() => paints.forEach((paint) => paint())).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

const shown = new Map<MarkPart, string>();
/** Writes a part's value in its row (only when it changed). */
export function showMark(part: MarkPart, text: string): void {
  if (shown.get(part) === text) return;
  const element = document.getElementById(`hudMark_${part}`);
  if (!element) return;
  shown.set(part, text);
  element.textContent = text;
}
