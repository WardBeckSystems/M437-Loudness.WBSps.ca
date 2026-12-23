/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The colours of the MXL (Media eXchange Layer) theme: the blue of the MXL square meters. The ground is their face colour, the text is the
 * white of their lettering, and no colour is purple.
 *
 * Why: the user asked for it (user, 2026-12-04: "the purple should match the blue of the meters and the data of the
 * loudness should as well"). Used by: palette.ts.
 */

/** The MXL colours. Why: applyThemePalette puts them over the dark palette. */
export const PAL_MXL: Record<string, string> = {
  bg: '#142f72',
  grid: '#24438f',
  gridTime: '#1d3a80',
  textMuted: '#a9c0ee',
  textLufsS: '#ffd84a', // The short-term trace: the yellow of the PPM (Peak Programme Meter) needle (it was purple).
  phase: 'rgba(147, 187, 255, 0.9)',
  fillLufsSolid: '#5a4050', fillPhaseSolid: '#2f4f9a',
};
