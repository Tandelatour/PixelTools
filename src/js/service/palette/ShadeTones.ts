import { Constants } from "@/Constants";
import { app } from "@/app";
import { getPaletteRampSize } from "@/service/palette/PaletteRampSize";
import { UserSettings } from "@/utils/UserSettings";
import { colorToInt } from "@/utils/core";

export type ShadeTones = {
  outline: string;
  dark: string;
  base: string;
  light: string;
};

const getLuminance = (color: string): number =>
  window.tinycolor(color).toHsl().l;

/** The palette row of a color, from dark to light, and its place in it. */
function getRamp(color: string): { ramp: string[]; index: number } | null {
  const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
  if (paletteId === Constants.CURRENT_COLORS_PALETTE_ID) {
    return null;
  }
  const colors = app.paletteService?.getPaletteById(paletteId)?.getColors();
  if (!colors) {
    return null;
  }
  const index = colors.findIndex(
    (candidate) => colorToInt(candidate) === colorToInt(color)
  );
  if (index === -1) {
    return null;
  }
  const rampSize = getPaletteRampSize(paletteId);
  const start = index - (index % rampSize);
  const ramp = colors.slice(start, start + rampSize);
  // A palette whose rows are not ramps would give random colors.
  const isRamp = ramp.every(
    (shade, i) => i === 0 || getLuminance(ramp[i - 1]) <= getLuminance(shade)
  );
  return isRamp ? { ramp, index: index - start } : null;
}

function shiftLightness(color: string, amount: number): string {
  const hsl = window.tinycolor(color).toHsl();
  hsl.l = Math.max(0, Math.min(1, hsl.l + amount));
  return window.tinycolor(hsl).toRgbString();
}

/** Shades around a color: from the selected palette, or else computed. */
export function getShadeTones(color: string): ShadeTones {
  const row = getRamp(color);
  if (!row) {
    return {
      outline: shiftLightness(color, -0.25),
      dark: shiftLightness(color, -0.12),
      base: color,
      light: shiftLightness(color, 0.12)
    };
  }
  const { ramp, index } = row;
  return {
    outline: ramp[Math.max(0, index - 2)],
    dark: ramp[Math.max(0, index - 1)],
    base: color,
    light: ramp[Math.min(ramp.length - 1, index + 1)]
  };
}

/** The colors of a pattern: a color, one shade darker and up to two lighter. */
export function getNearbyShades(color: string): string[] {
  const row = getRamp(color);
  if (!row) {
    return [-0.1, 0, 0.1, 0.2].map((amount) => shiftLightness(color, amount));
  }
  return row.ramp.slice(Math.max(0, row.index - 1), row.index + 3);
}
