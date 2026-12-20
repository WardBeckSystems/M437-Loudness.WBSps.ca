/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The conversion from mean-square power to LUFS (Loudness Units relative to Full Scale).
 *
 * Why: one function in each file (the rule of this assembly/ folder). Used by the XTM (Ward-Beck XTM console) assembly/core/processBlock.ts.
 */
import { LUFS_OFFSET, LUFS_FLOOR, LUFS_POWER_GATE } from "./constants";

/** Changes a mean-square power to LUFS, with a floor of −70 LUFS. Why: the meters show LUFS, not power. */
// @ts-ignore: decorator
@inline
export function powerToLufs(meanSquare: f64): f64 {
  return (meanSquare > LUFS_POWER_GATE) ? LUFS_OFFSET + 10.0 * Math.log10(meanSquare) : LUFS_FLOOR;
}
