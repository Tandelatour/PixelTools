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

/** Darkest place in its row for the middle shade of a volume. */
const MIN_VOLUME_INDEX = 2;

/**
 * The color some steps darker (negative) or lighter along its palette row. A
 * color too dark to have two shades below it is taken a little higher, unless
 * the minimum says otherwise.
 */
export function createShader(
  color: string,
  minimum: number = MIN_VOLUME_INDEX
): (steps: number) => string {
  const row = getRamp(color);
  if (!row) {
    return (steps) => (steps ? shiftLightness(color, steps * 0.1) : color);
  }
  const last = row.ramp.length - 1;
  const middle = Math.min(last, Math.max(minimum, row.index));
  return (steps) => row.ramp[Math.max(0, Math.min(last, middle + steps))];
}

/** The sun on green leaves turns them to yellow. */
const SUNNY_LEAF = { h: 71, s: 0.65, l: 0.65 };
const BRIGHT_LEAF = { h: 67, s: 0.77, l: 0.79 };

function isGreen(color: string): boolean {
  const { h, s } = window.tinycolor(color).toHsl();
  return h >= 75 && h <= 175 && s >= 0.1;
}

/** The closest color of the selected palette, if there is one close enough. */
function findInPalette(color: typeof SUNNY_LEAF): string | null {
  const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
  const colors =
    paletteId === Constants.CURRENT_COLORS_PALETTE_ID
      ? []
      : app.paletteService?.getPaletteById(paletteId)?.getColors() || [];
  const target = window.tinycolor(color).toRgb();
  const [nearest] = colors
    .map((candidate) => {
      const { r, g, b } = window.tinycolor(candidate).toRgb();
      const distance = Math.hypot(r - target.r, g - target.g, b - target.b);
      return { candidate, distance };
    })
    .sort((a, b) => a.distance - b.distance);
  return nearest && nearest.distance < 60 ? nearest.candidate : null;
}

/** Shades of a foliage: greens get a yellow-green light, from the palette. */
export function createLeafShader(color: string): (steps: number) => string {
  const getShade = createShader(color);
  const sunny = isGreen(color) ? findInPalette(SUNNY_LEAF) : null;
  return (steps) => (steps >= 2 && sunny ? sunny : getShade(steps));
}

/**
 * The shades of a foliage in a number of levels, from 0 for the darkest: they
 * follow each other in the palette row, none is skipped. Below 0: the outline.
 */
export function createLeafLevels(
  color: string,
  count: number
): (level: number) => string {
  const row = getRamp(color);
  if (!row) {
    const middle = Math.floor(count / 2);
    return (level) =>
      shiftLightness(
        color,
        (Math.max(-1, Math.min(count - 1, level)) - middle) * 0.09
      );
  }
  const { ramp, index } = row;
  // The chosen color, one lighter, and the rest darker, as far as they go.
  const top = Math.min(ramp.length - 1, Math.max(index + 1, count - 1));
  const colors = Array.from(
    { length: count },
    (_, level) => ramp[Math.max(0, top - count + 1 + level)]
  );
  if (isGreen(color)) {
    const sunny = findInPalette(SUNNY_LEAF);
    const bright = count > 5 ? findInPalette(BRIGHT_LEAF) : null;
    colors[count - (bright ? 2 : 1)] = sunny || colors[count - 1];
    colors[count - 1] = bright || colors[count - 1];
  }
  const outline = ramp[Math.max(0, top - count)];
  return (level) => (level < 0 ? outline : colors[Math.min(count - 1, level)]);
}
