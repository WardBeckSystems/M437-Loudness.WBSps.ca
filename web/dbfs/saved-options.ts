/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The trace visibility and the display options that the browser keeps in localStorage.
 *
 * Why: the scope must open with the user's last choices. Used by: dbfs-view.ts.
 */

import { loudnessStandardName, type LoudnessStandardName } from './loudness-standards';

/** The saved options of the scope. Why: the constructor of DbfsView copies them into the view. */
export interface SavedScopeOptions {
  showLeftChannel: boolean;
  showRightChannel: boolean;
  showSum: boolean;
  showDifference: boolean;
  showLufs: boolean;
  showLufsShortTerm: boolean;
  showLufsIntegrated: boolean;
  show0DbfsLine: boolean;
  loudnessStandard: LoudnessStandardName;
  showCaptions: boolean;
  isDocked: boolean;
}

/** Gives a saved boolean, or fallback when no value is saved. Why: each option has a default. */
function savedSwitch(key: string, fallback: boolean): boolean {
  const saved = localStorage.getItem(key);
  return saved !== null ? saved === 'true' : fallback;
}

/** Reads the saved options. By default, only the sum, the loudness and the 0 dBFS line are on. Why: the view opens with them. */
export function loadSavedScopeOptions(): SavedScopeOptions {
  return {
    showLeftChannel: savedSwitch('xtm_scope_show_cha', false),
    showRightChannel: savedSwitch('xtm_scope_show_chb', false),
    showSum: savedSwitch('xtm_scope_show_sum', true),
    showDifference: savedSwitch('xtm_scope_show_diff', false),
    showLufs: savedSwitch('xtm_scope_show_lufs', true),
    showLufsShortTerm: savedSwitch('xtm_scope_show_lufs_s', false),
    showLufsIntegrated: savedSwitch('xtm_scope_show_lufs_i', false),
    show0DbfsLine: savedSwitch('xtm_scope_show_0dbfs', true), // The 0 dBFS line is on by default.
    loudnessStandard: loudnessStandardName(localStorage.getItem('xtm_scope_loudness_standard')),
    showCaptions: savedSwitch('xtm_scope_show_captions', true), // They show only while the M5040C writes captions.
    isDocked: localStorage.getItem('xtm_hud_docked') === 'true' // The HUD docks below the right meter, beside the LED.
  };
}
