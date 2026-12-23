/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The card of one Nielsen watermark on the loudness scope: each field of its code, as the Tap found it.
 * A hover shows it, and a click pins it. It uses the styles of the NTP (Network Time Protocol) receipt card (ntp-receipt.css).
 *
 * Why: the card is a DOM (Document Object Model) element with its own state, separate from the markers (watermark-marks.ts).
 * Used by: init-canvas.ts, pointer-input.ts.
 */
import { watermarkFeed, type WatermarkDetection } from '../../../src/app/watermark-feed';



/** Escapes text for HTML (HyperText Markup Language). Why: the fields come from the Tap and go into innerHTML. */
const escapeText = (text: string) => text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Controls the watermark card. Why: one object keeps the pin and the hide timer. */
class WatermarkCard {
  private element: HTMLElement | null = null;
  private pinned = false;
  private shown: WatermarkDetection | null = null;
  private hideTimer: number | null = null;

  /** Makes the card element in the container (once) and connects its events. Why: initialiseCanvas calls it once. */
  initialise(container: HTMLElement): void {
    let card = container.querySelector('#dbfsWatermarkCard') as HTMLElement | null;
    if (!card) {
      card = document.createElement('div');
      card.id = 'dbfsWatermarkCard';
      card.className = 'ntp-receipt-card wm-card';
      card.style.display = 'none';
      container.appendChild(card);
    }
    this.element = card;
    card.addEventListener('click', (domEvent) => domEvent.stopPropagation());
    card.addEventListener('pointerenter', () => { if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null; } });
    card.addEventListener('pointerleave', () => { if (!this.pinned) this.hideLater(); });
  }

  /** Shows the detection beside the pointer. Why: a hover on a marker shows it. */
  show(detection: WatermarkDetection, clientHorizontal: number, clientVertical: number, wrap: DOMRect): void {
    if (!this.element) return;
    if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null; }
    if (this.shown !== detection) this.render(detection);
    this.shown = detection;
    this.element.style.display = 'block';
    const width = 320;
    let left = clientHorizontal - wrap.left + 16;
    if (left + width > wrap.width - 12) left = clientHorizontal - wrap.left - width - 16;
    this.element.style.left = `${Math.max(12, Math.round(left))}px`;
    this.element.style.top = `${Math.max(12, Math.round(clientVertical - wrap.top + 12))}px`;
  }

  /** Pins the card of a detection, or hides it when it is already pinned. Why: a click on a marker calls it. */
  togglePin(detection: WatermarkDetection, clientHorizontal: number, clientVertical: number, wrap: DOMRect): void {
    if (this.pinned && this.shown === detection) { this.hide(true); return; }
    this.pinned = true;
    this.show(detection, clientHorizontal, clientVertical, wrap);
  }

  /** Hides the card. A pinned card hides only with force. Why: the close key forces it. */
  hide(force = false): void {
    if (this.pinned && !force) return;
    this.pinned = false;
    this.shown = null;
    if (this.element) this.element.style.display = 'none';
  }

  /** Hides the card after milliseconds, if it is not pinned. Why: the pointer can move from the marker to the card. */
  hideLater(milliseconds = 250): void {
    if (this.pinned) return;
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.hide(), milliseconds);
  }

  /** Writes the detection into the card and connects its close and copy keys. Why: show calls it for a new detection. */
  private render(detection: WatermarkDetection): void {
    if (!this.element) return;
    const when = new Date(watermarkFeed.localMilliseconds(detection));
    const where = detection.offset_s == null ? '' : (detection.kind === 'id3' ? `PTS ${detection.offset_s.toFixed(3)} s` : `${detection.offset_s.toFixed(2)} s in`);
    const rows = (detection.fields.length ? detection.fields : [detection.code])
      .map((field, index) => `<div class="ntp-receipt-row"><span class="ntp-lbl">${index + 1}</span><span class="ntp-val mono wm-field">${escapeText(field)}</span></div>`)
      .join('');
    this.element.innerHTML = `
      <div class="ntp-card-header">
        <div class="ntp-card-title-group">
          <div class="ntp-card-badge wm-badge">NIELSEN · ${escapeText(detection.system)}</div>
          <div class="ntp-card-id">${escapeText(watermarkFeed.sourceName(detection.watch))}</div>
        </div>
        <div class="ntp-card-actions"><button type="button" class="ntp-card-btn" data-wm="close" title="Close">✕</button></div>
      </div>
      <div class="ntp-card-body">
        <div class="ntp-receipt-row"><span class="ntp-lbl">FOUND</span><span class="ntp-val mono">${when.toLocaleTimeString()}${where ? ' · ' + where : ''}${detection.confidence != null ? ` · ${(detection.confidence * 100).toFixed(0)}%` : ''}</span></div>
        <div class="ntp-receipt-divider"></div>
        ${rows}
      </div>
      <div class="ntp-card-footer"><button type="button" class="ntp-action-btn" data-wm="copy">Copy JSON</button></div>`;
    this.element.querySelector('[data-wm="close"]')?.addEventListener('click', () => this.hide(true));
    const copy = this.element.querySelector('[data-wm="copy"]') as HTMLElement | null;
    copy?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(detection, null, 2)); copy.textContent = 'Copied'; } catch { copy.textContent = 'Error'; }
      setTimeout(() => { copy.textContent = 'Copy JSON'; }, 1500);
    });
  }
}

/** The one watermark card of the scope. Why: init-canvas.ts and pointer-input.ts use the same card. */
export const watermarkCard = new WatermarkCard();
