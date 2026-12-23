/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The choice of the scope palette for the page's theme.
 *
 * Why: each theme has its own colours, and one function picks them. Used by: graph.ts and the other drawing files.
 */
import type { DbfsView } from '../dbfs-view';
import { PAL_MC } from './palette-mccurdy';
import { PAL_WBS_CA } from './palette-wbs-ca';
import { PAL_WBS_UK } from './palette-wbs-uk';
import { PAL_MC_DARK } from './palette-mccurdy-dark';
import { PAL_MXL } from './palette-mxl';
import { PAL_WIREFRAME } from './palette-wireframe';
import { PAL_BLUEPRINT } from './palette-blueprint';

/**
 * Sets view.PAL for the page's theme and gives true for a light background.
 *
 * Ward-Beck.ca = M600 cream aluminium, McCurdy = cream paper, McCurdy.ca = studio blue, MXL (Media eXchange Layer) = the blue of its meters,
 * British Ward Beck = the navy of its modules.
 * Why: the scope must look like part of the theme. The caller uses the light flag for the text colours.
 */
export function applyThemePalette(view: DbfsView): boolean {
  if (!view.PAL_DARK) view.PAL_DARK = { ...view.PAL };

  const isWbsCa = document.body.classList.contains('theme-wbs-ca');
  const isMcLight = document.body.classList.contains('theme-mccurdy');
  const isMcDark = document.body.classList.contains('theme-mccurdy-dark');

  if (document.body.classList.contains('theme-wireframe')) {
    // first: the wireframe look keeps the Ward-Beck.ca class beside its own
    view.PAL = { ...view.PAL_DARK, ...PAL_WIREFRAME };
    return false; // White on black.
  } else if (document.body.classList.contains('theme-blueprint')) {
    view.PAL = { ...view.PAL_DARK, ...PAL_BLUEPRINT };
    return false; // White on blue.
  } else if (isWbsCa) {
    view.PAL = { ...view.PAL_DARK, ...PAL_WBS_CA };
    return true; // A light cream and champagne background.
  } else if (isMcLight) {
    view.PAL = { ...view.PAL_DARK, ...PAL_MC };
    return true; // Light cream paper.
  } else if (document.body.classList.contains('theme-mxl')) {
    view.PAL = { ...view.PAL_DARK, ...PAL_MXL };
    return false; // The blue of the MXL meters.
  } else if (document.body.classList.contains('theme-wbs-uk')) {
    view.PAL = { ...view.PAL_DARK, ...PAL_WBS_UK };
    return false; // The navy slate of the British modules.
  } else if (isMcDark) {
    view.PAL = { ...view.PAL_DARK, ...PAL_MC_DARK };
    return false; // A studio blue background.
  } else {
    view.PAL = view.PAL_DARK;
    return false; // A dark mastering background.
  }
}
