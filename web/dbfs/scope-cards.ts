/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The two cards of the scope (the NTP (Network Time Protocol) receipt card and the watermark card), loaded on first
 * use: the first hover or click on a maple leaf or a watermark mark loads their code with import().
 *
 * Why: nobody sees a card at launch, so their code stays out of the launch JavaScript of the XTM (Ward-Beck XTM console), which the deploy
 * gates (docs/perf-baseline.json, mainJsKB). Every call made while the code loads waits for it, in the order of the
 * calls, so a hover then a quick leave still ends with the card hidden.
 * Used by: pointer-input.ts.
 */
import type { ntpReceiptCard } from './ntp-receipt-card';
import type { watermarkCard } from './watermark-card';

/** The two card controllers, each made and placed in the canvas wrapper. */
export interface ScopeCards {
  ntpReceiptCard: typeof ntpReceiptCard;
  watermarkCard: typeof watermarkCard;
}

let loadedCards: ScopeCards | null = null;
let cardsLoading: Promise<ScopeCards> | null = null;

/** Loads both cards one time and places them in the wrapper. Why: the first hover or click on a mark needs them. */
function loadScopeCards(wrapper: HTMLElement): Promise<ScopeCards> {
  if (!cardsLoading) {
    cardsLoading = Promise.all([import('./ntp-receipt-card'), import('./watermark-card')])
      .then(([ntpReceiptCardModule, watermarkCardModule]) => {
        ntpReceiptCardModule.ntpReceiptCard.initialise(wrapper);
        watermarkCardModule.watermarkCard.initialise(wrapper);
        loadedCards = { ntpReceiptCard: ntpReceiptCardModule.ntpReceiptCard, watermarkCard: watermarkCardModule.watermarkCard };
        return loadedCards;
      });
  }
  return cardsLoading;
}

/**
 * Runs the action on the cards: at once when they are loaded, after the load when it is under way. With `load` false
 * (a hide) and nothing loaded yet, there is no card to hide and the action is dropped.
 * Why: a show loads the cards; a hide never does.
 */
export function withScopeCards(wrapper: HTMLElement, load: boolean, action: (cards: ScopeCards) => void): void {
  if (loadedCards) { action(loadedCards); return; }
  if (!cardsLoading && !load) return;
  void loadScopeCards(wrapper).then(action);
}
