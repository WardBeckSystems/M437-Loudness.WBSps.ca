/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The card of one Nielsen watermark on the loudness scope: each field of its code, as the Tap found it.
 * A hover shows it, and a click pins it. It uses the styles of the NTP receipt card (ntp-receipt.css).
 *
 * Why: the card is a DOM element with its own state, separate from the markers (watermark-marks.ts).
 * Used by: init-canvas.ts, pointer-input.ts.
 */
import { watermarkFeed, type WatermarkDetection } from '../../../src/app/watermark-feed';



/** Escapes text for HTML. Why: the fields come from the Tap and go into innerHTML. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Controls the watermark card. Why: one object keeps the pin and the hide timer. */
class WatermarkCard {
  private el: HTMLElement | null = null;
  private pinned = false;
  private shown: WatermarkDetection | null = null;
  private hideT: number | null = null;

  /** Makes the card element in the container (once) and connects its events. Why: initCanvas calls it once. */
  init(container: HTMLElement): void {
    let card = container.querySelector('#dbfsWatermarkCard') as HTMLElement | null;
    if (!card) {
      card = document.createElement('div');
      card.id = 'dbfsWatermarkCard';
      card.className = 'ntp-receipt-card wm-card';
      card.style.display = 'none';
      container.appendChild(card);
    }
    this.el = card;
    card.addEventListener('click', (e) => e.stopPropagation());
    card.addEventListener('pointerenter', () => { if (this.hideT) { clearTimeout(this.hideT); this.hideT = null; } });
    card.addEventListener('pointerleave', () => { if (!this.pinned) this.hideLater(); });
  }

  /** Shows the detection beside the pointer. Why: a hover on a marker shows it. */
  show(d: WatermarkDetection, clientX: number, clientY: number, wrap: DOMRect): void {
    if (!this.el) return;
    if (this.hideT) { clearTimeout(this.hideT); this.hideT = null; }
    if (this.shown !== d) this.render(d);
    this.shown = d;
    this.el.style.display = 'block';
    const w = 320;
    let left = clientX - wrap.left + 16;
    if (left + w > wrap.width - 12) left = clientX - wrap.left - w - 16;
    this.el.style.left = `${Math.max(12, Math.round(left))}px`;
    this.el.style.top = `${Math.max(12, Math.round(clientY - wrap.top + 12))}px`;
  }

  /** Pins the card of a detection, or hides it when it is already pinned. Why: a click on a marker calls it. */
  togglePin(d: WatermarkDetection, clientX: number, clientY: number, wrap: DOMRect): void {
    if (this.pinned && this.shown === d) { this.hide(true); return; }
    this.pinned = true;
    this.show(d, clientX, clientY, wrap);
  }

  /** Hides the card. A pinned card hides only with force. Why: the close key forces it. */
  hide(force = false): void {
    if (this.pinned && !force) return;
    this.pinned = false;
    this.shown = null;
    if (this.el) this.el.style.display = 'none';
  }

  /** Hides the card after ms, if it is not pinned. Why: the pointer can move from the marker to the card. */
  hideLater(ms = 250): void {
    if (this.pinned) return;
    if (this.hideT) clearTimeout(this.hideT);
    this.hideT = window.setTimeout(() => this.hide(), ms);
  }

  /** Writes the detection into the card and connects its close and copy keys. Why: show calls it for a new detection. */
  private render(d: WatermarkDetection): void {
    if (!this.el) return;
    const when = new Date(watermarkFeed.localMilliseconds(d));
    const where = d.offset_s == null ? '' : (d.kind === 'id3' ? `PTS ${d.offset_s.toFixed(3)} s` : `${d.offset_s.toFixed(2)} s in`);
    const rows = (d.fields.length ? d.fields : [d.code])
      .map((f, i) => `<div class="ntp-receipt-row"><span class="ntp-lbl">${i + 1}</span><span class="ntp-val mono wm-field">${esc(f)}</span></div>`)
      .join('');
    this.el.innerHTML = `
      <div class="ntp-card-header">
        <div class="ntp-card-title-group">
          <div class="ntp-card-badge wm-badge">NIELSEN · ${esc(d.system)}</div>
          <div class="ntp-card-id">${esc(watermarkFeed.sourceName(d.watch))}</div>
        </div>
        <div class="ntp-card-actions"><button type="button" class="ntp-card-btn" data-wm="close" title="Close">✕</button></div>
      </div>
      <div class="ntp-card-body">
        <div class="ntp-receipt-row"><span class="ntp-lbl">FOUND</span><span class="ntp-val mono">${when.toLocaleTimeString()}${where ? ' · ' + where : ''}${d.confidence != null ? ` · ${(d.confidence * 100).toFixed(0)}%` : ''}</span></div>
        <div class="ntp-receipt-divider"></div>
        ${rows}
      </div>
      <div class="ntp-card-footer"><button type="button" class="ntp-action-btn" data-wm="copy">Copy JSON</button></div>`;
    this.el.querySelector('[data-wm="close"]')?.addEventListener('click', () => this.hide(true));
    const copy = this.el.querySelector('[data-wm="copy"]') as HTMLElement | null;
    copy?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(d, null, 2)); copy.textContent = 'Copied'; } catch { copy.textContent = 'Error'; }
      setTimeout(() => { copy.textContent = 'Copy JSON'; }, 1500);
    });
  }
}

/** The one watermark card of the scope. Why: init-canvas.ts and pointer-input.ts use the same card. */
export const watermarkCard = new WatermarkCard();
