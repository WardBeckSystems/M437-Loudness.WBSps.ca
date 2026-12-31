/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NTP (Network Time Protocol) receipt card on the scope: a hover shows it, a click pins it.
 *
 * Why: the card is a DOM (Document Object Model) element with its own state, separate from the canvas drawing (ntp-dots.ts).
 * Used by: init-canvas.ts, pointer-input.ts.
 */
import type { DbfsView } from '../dbfs-view';
import type { NtpReceipt } from '../../../src/time/ntp-types';
import { ntpService } from '../../../src/time/ntp-service';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The keys that the copied receipt keeps (a format people read and paste, so it is not renamed). */
const COPIED_KEYS: Record<string, string> = {
  offsetMilliseconds: 'offsetMs', roundTripDelayMilliseconds: 'roundTripDelayMs', jitterMilliseconds: 'jitterMs',
  clientSentAt: 't1ClientTx', serverReceivedAt: 't2ServerRx', serverSentAt: 't3ServerTx', clientReceivedAt: 't4ClientRx',
};
/** Writes each object of a receipt with the copied keys, in the same order. */
const asCopiedKeys = (_key: string, value: unknown): unknown => (value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).map(([name, field]) => [COPIED_KEYS[name] ?? name, field]))
  : value);

/**
 * Controls the NTP receipt card on the scope (floating or pinned).
 *
 * Why: a click on a maple leaf must show the full receipt: the server, its source and status, the offset and, for an
 * HTTP (HyperText Transfer Protocol) check, its time stamps.
 */
export class NtpReceiptCardController {
  private element: HTMLElement | null = null;
  private currentReceipt: NtpReceipt | null = null;
  private isPinned: boolean = false;
  private hideTimeout: any = null;

  /** Makes the card element in the container (once) and connects its events. Why: initialiseCanvas calls it once. */
  public initialise(container: HTMLElement): void {
    let card = container.querySelector('#dbfsNtpReceiptCard') as HTMLElement | null;
    if (!card) {
      card = document.createElement('div');
      card.id = 'dbfsNtpReceiptCard';
      card.className = 'ntp-receipt-card';
      card.style.display = 'none';
      container.appendChild(card);
    }
    this.element = card;
    this.bindEvents();
  }

  /** Stops clicks in the card, and hides the card after the pointer leaves it. Why: the card must stay while the pointer is on it. */
  private bindEvents(): void {
    if (!this.element) return;

    // Prevent clicks inside card from bubbling to canvas
    this.element.addEventListener('click', (domEvent) => {
      domEvent.stopPropagation();
    });

    this.element.addEventListener('pointerenter', () => {
      if (this.hideTimeout) {
        clearTimeout(this.hideTimeout);
        this.hideTimeout = null;
      }
    });

    this.element.addEventListener('pointerleave', () => {
      if (!this.isPinned) {
        this.hideWithDelay(250);
      }
    });
  }

  /** Shows the receipt beside the pointer, kept in the wrapper. Why: a hover on a maple leaf shows it. */
  public showReceipt(receipt: NtpReceipt, clientHorizontal: number, clientVertical: number, wrapperBounds: DOMRect): void {
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
      this.hideTimeout = null;
    }
    if (!this.element) return;

    this.currentReceipt = receipt;
    this.renderContent(receipt);

    this.element.style.display = 'block';

    // Put the card beside the pointer, in the wrapper.
    const cardWidth = 340;
    const cardHeight = 340;
    let left = clientHorizontal - wrapperBounds.left + 16;
    let top = clientVertical - wrapperBounds.top - cardHeight / 2;

    if (left + cardWidth > wrapperBounds.width - 12) {
      left = clientHorizontal - wrapperBounds.left - cardWidth - 16;
    }
    if (left < 12) left = 12;

    if (top + cardHeight > wrapperBounds.height - 12) {
      top = wrapperBounds.height - cardHeight - 12;
    }
    if (top < 12) top = 12;

    this.element.style.left = `${Math.round(left)}px`;
    this.element.style.top = `${Math.round(top)}px`;
  }

  /** Hides the card. A pinned card hides only with force. Why: the close key forces it. */
  public hide(force: boolean = false): void {
    if (this.isPinned && !force) return;
    if (this.hideTimeout) clearTimeout(this.hideTimeout);
    if (this.element) {
      this.element.style.display = 'none';
    }
    this.isPinned = false;
  }

  /** Hides the card after delayMilliseconds, if it is not pinned. Why: the pointer can move from the leaf to the card. */
  public hideWithDelay(delayMilliseconds: number = 200): void {
    if (this.isPinned) return;
    if (this.hideTimeout) clearTimeout(this.hideTimeout);
    this.hideTimeout = setTimeout(() => {
      this.hide();
    }, delayMilliseconds);
  }

  /** Pins the card of a receipt, or unpins it when it is already pinned. Why: a click on a maple leaf calls it. */
  public togglePin(receipt: NtpReceipt, clientHorizontal: number, clientVertical: number, wrapperBounds: DOMRect): void {
    if (this.isPinned && this.currentReceipt?.id === receipt.id) {
      this.isPinned = false;
      this.hide(true);
    } else {
      this.isPinned = true;
      this.showReceipt(receipt, clientHorizontal, clientVertical, wrapperBounds);
      const pinButton = this.element?.querySelector('#btnPinNtpReceipt');
      if (pinButton) pinButton.classList.add('active');
    }
  }

  /** Writes the receipt into the card and connects its keys (close, pin, copy, sync, clock). Why: showReceipt and Sync Now call it. */
  private renderContent(receipt: NtpReceipt): void {
    if (!this.element) return;

    const off = receipt.offsetMilliseconds;
    const offsetText = off === null ? '—' : `${off >= 0 ? '+' : ''}${off.toFixed(3)} ms`;
    const offsetClass = off === null ? '' : Math.abs(off) < 1.0 ? 'good' : (Math.abs(off) < 10.0 ? 'warn' : 'bad');
    const badge = receipt.syncSource === 'tap' ? (receipt.nrc ? 'NRC-CNRC NTP RECEIPT' : 'NTP RECEIPT') : 'HTTP DATE CHECK';
    const stratum = receipt.stratum === null ? '' : `STRATUM ${receipt.stratum}${receipt.referenceId ? ` (${escapeMarkup(receipt.referenceId)})` : ''} · `;
    const millisecondsText = (value: number | null, digits: number) => value === null ? '—' : `${value.toFixed(digits)} ms`;
    const iso = (time: number) => new Date(time).toISOString().slice(11, 23);
    // An HTTP check has its own time stamps; a Tap receipt has only chrony's values.
    const ledger = receipt.ledger ? `
        <div class="ntp-receipt-divider"></div>

        <div class="ntp-ledger-section">
          <div class="ntp-ledger-title">TIME STAMPS</div>
          <div class="ntp-ledger-grid">
            <div class="ntp-ledger-cell"><span class="k">T1 (page sent):</span> <span class="v mono">${iso(receipt.ledger.clientSentAt)}</span></div>
            <div class="ntp-ledger-cell"><span class="k">Date header:</span> <span class="v mono">${iso(receipt.ledger.serverReceivedAt)}</span></div>
            <div class="ntp-ledger-cell"><span class="k">T4 (page got):</span> <span class="v mono">${iso(receipt.ledger.clientReceivedAt)}</span></div>
          </div>
        </div>` : '';

    this.element.innerHTML = `
      <div class="ntp-card-header">
        <div class="ntp-card-title-group">
          <div class="ntp-card-badge">${badge}</div>
          <div class="ntp-card-id">${receipt.status}</div>
        </div>
        <div class="ntp-card-actions">
          <button type="button" class="ntp-card-btn ${this.isPinned ? 'active' : ''}" id="btnPinNtpReceipt" title="${this.isPinned ? 'Unpin Card' : 'Pin Card Open'}">📌</button>
          <button type="button" class="ntp-card-btn" id="btnCloseNtpReceipt" title="Close">✕</button>
        </div>
      </div>

      <div class="ntp-card-body">
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">TIME SERVER:</span>
          <span class="ntp-val mono ntp-srv">${escapeMarkup(receipt.server)}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">SOURCE:</span>
          <span class="ntp-val ntp-muted">${receipt.serverName === receipt.server ? '' : `${escapeMarkup(receipt.serverName)} · `}${stratum}${receipt.protocol}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">UTC TIME:</span>
          <span class="ntp-val mono text-cyan">${receipt.isoUtc.replace('T', ' ').replace('Z', ' UTC')}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">LOCAL TIME:</span>
          <span class="ntp-val mono text-yellow">${new Date(receipt.timestamp).toLocaleTimeString()}</span>
        </div>

        <div class="ntp-receipt-divider"></div>

        <div class="ntp-grid-stats">
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">CLOCK OFFSET (θ)</div>
            <div class="ntp-stat-val mono ${offsetClass}">${offsetText}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">ROUND-TRIP (δ)</div>
            <div class="ntp-stat-val mono">${millisecondsText(receipt.roundTripDelayMilliseconds, 2)}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">JITTER (σ)</div>
            <div class="ntp-stat-val mono">${receipt.jitterMilliseconds === null ? '—' : `±${receipt.jitterMilliseconds.toFixed(3)} ms`}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">PRECISION</div>
            <div class="ntp-stat-val mono">${receipt.precision}</div>
          </div>
        </div>
${ledger}
      </div>

      <div class="ntp-card-footer">
        <button type="button" class="ntp-action-btn" id="btnCopyNtpReceipt">📋 Copy JSON</button>
        <button type="button" class="ntp-action-btn" id="btnSyncAnotherNtp">🔄 Sync Now</button>
        <button type="button" class="ntp-action-btn ntp-clock-btn" id="btnOpenClockFromReceipt">⏱ Master Clock</button>
      </div>
    `;

    // Connect the keys.
    const closeButton = this.element.querySelector('#btnCloseNtpReceipt');
    if (closeButton) {
      closeButton.addEventListener('click', () => {
        this.hide(true);
      });
    }

    const pinToggleButton = this.element.querySelector('#btnPinNtpReceipt');
    if (pinToggleButton) {
      pinToggleButton.addEventListener('click', () => {
        this.isPinned = !this.isPinned;
        pinToggleButton.classList.toggle('active', this.isPinned);
      });
    }

    const copyButton = this.element.querySelector('#btnCopyNtpReceipt');
    if (copyButton) {
      copyButton.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(JSON.stringify(receipt, asCopiedKeys, 2));
          copyButton.textContent = '✓ Copied!';
          setTimeout(() => { if (copyButton) copyButton.textContent = '📋 Copy JSON'; }, 1800);
        } catch {
          copyButton.textContent = 'Error';
        }
      });
    }

    const syncButton = this.element.querySelector('#btnSyncAnotherNtp');
    if (syncButton) {
      syncButton.addEventListener('click', async () => {
        syncButton.textContent = '⏳ Syncing...';
        const newReceipt = await ntpService.syncNow();
        // No answer (no Tap, no web server): keep the card and say so.
        syncButton.textContent = newReceipt ? '✓ Synced!' : 'No answer';
        if (newReceipt) this.renderContent(newReceipt);
        setTimeout(() => { if (syncButton) syncButton.textContent = '🔄 Sync Now'; }, 1500);
      });
    }

    const clockButton = this.element.querySelector('#btnOpenClockFromReceipt');
    if (clockButton) {
      clockButton.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('xtm:open-clock'));
      });
    }
  }
}

/** The one NTP receipt card of the scope. Why: init-canvas.ts and pointer-input.ts use the same card. */
export const ntpReceiptCard = new NtpReceiptCardController();
