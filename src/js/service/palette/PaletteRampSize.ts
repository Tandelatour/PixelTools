import { Constants } from "@/Constants";
import {
  COSYRPG_V4_PALETTE_ID,
  COSYRPG_V4_RAMP_SIZE
} from "@/service/palette/CosyRpgPaletteV4";
import { MAP_PALETTE_ID } from "@/service/palette/MapPalette";
import { UserSettings } from "@/utils/UserSettings";

/** The shade counts offered in the palette panel. */
export const PALETTE_RAMP_SIZE_CHOICES: number[] = [2, 3, 4, 5, 6, 7, 8];

const DEFAULT_RAMP_SIZES: Record<string, number> = {
  [MAP_PALETTE_ID]: 5,
  [COSYRPG_V4_PALETTE_ID]: COSYRPG_V4_RAMP_SIZE
};

/**
 * Number of shades per ramp of a palette: the colors shown on one row of the
 * palette panel, and the range Palette shade moves along. The user picks it
 * per palette; built-in palettes have their own default, others use 4.
 */
export const getPaletteRampSize = function (paletteId: string): number {
  const sizes = UserSettings.get(UserSettings.PALETTE_RAMP_SIZES);
  const size = sizes && sizes[paletteId];
  if (typeof size === "number" && size >= 1) {
    return size;
  }
  return DEFAULT_RAMP_SIZES[paletteId] || Constants.PALETTE_RAMP_SIZE;
};

export const setPaletteRampSize = function (
  paletteId: string,
  size: number
): void {
  const sizes = Object.assign(
    {},
    UserSettings.get(UserSettings.PALETTE_RAMP_SIZES)
  );
  sizes[paletteId] = size;
  UserSettings.set(UserSettings.PALETTE_RAMP_SIZES, sizes);
};
