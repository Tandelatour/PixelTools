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

/** Neighbors of a color in its palette row, which goes from dark to light. */
function getRampTones(color: string): ShadeTones | null {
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
  const end = Math.min(start + rampSize, colors.length) - 1;
  const tones = {
    outline: colors[Math.max(start, index - 2)],
    dark: colors[Math.max(start, index - 1)],
    base: color,
    light: colors[Math.min(end, index + 1)]
  };
  // A palette whose rows are not ramps would give random colors.
  const isRamp =
    getLuminance(tones.outline) <= getLuminance(tones.dark) &&
    getLuminance(tones.dark) <= getLuminance(color) &&
    getLuminance(color) <= getLuminance(tones.light);
  return isRamp ? tones : null;
}

function shiftLightness(color: string, amount: number): string {
  const hsl = window.tinycolor(color).toHsl();
  hsl.l = Math.max(0, Math.min(1, hsl.l + amount));
  return window.tinycolor(hsl).toRgbString();
}

/** Shades around a color: from the selected palette, or else computed. */
export function getShadeTones(color: string): ShadeTones {
  return (
    getRampTones(color) || {
      outline: shiftLightness(color, -0.25),
      dark: shiftLightness(color, -0.12),
      base: color,
      light: shiftLightness(color, 0.12)
    }
  );
}
