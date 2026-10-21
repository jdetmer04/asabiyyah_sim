import { PARAMS } from "./paramTable";

/**
 * All sim parameters in one object, exposed as live sliders in the UI.
 * Symbols follow docs/core-rules.md. Values are placeholders until tuned.
 *
 * The parameters themselves (names, docs, defaults, slider ranges, groups) are
 * defined once, in sim/paramTable.ts. `SimConfig` and `defaultConfig` are
 * derived from that table, and so is the UI's slider panel (ui/params.ts).
 *
 * Scale: nothing here is per hex, so maps of any hex size share one config.
 * Distances are in km. Amounts that grow with cell area (theta, R0) and the
 * irrigation decay are given for a REF_HEX_KM hex (10 km, 86.6 km^2, where
 * they were tuned) and scaled by area or distance on other maps.
 */
export type SimConfig = {
  -readonly [K in keyof typeof PARAMS]: (typeof PARAMS)[K]["kind"] extends "number" ? number : boolean;
};

/** Hex size (km) that the area-dependent parameters are given for. */
export const REF_HEX_KM = 10;

/** Linear and area scale of a map's hexes relative to REF_HEX_KM (exactly 1 on the 10 km map). */
export function hexScale(hexKm: number): { s: number; area: number } {
  const s = hexKm / REF_HEX_KM;
  return { s, area: s * s };
}

export const defaultConfig: Readonly<SimConfig> = Object.fromEntries(
  Object.entries(PARAMS).map(([key, p]) => [key, p.def]),
) as SimConfig;
