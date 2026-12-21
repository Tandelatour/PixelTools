/**
 * Replaces the colors of pixels by the nearest colors of a palette, for a
 * sprite pasted with colors that are not the palette's.
 *
 * Colors are compared in OKLab, where distances follow what the eye sees,
 * with lightness counting a bit less than hue and saturation, so that a
 * green stays a green rather than becoming a gray of the same lightness.
 * Pixels keep their transparency.
 */

/** How much lightness counts, compared to hue and saturation. */
const LIGHTNESS_WEIGHT = 0.6;

type Lab = [number, number, number];

const toLinear = function (channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

export const rgbToOklab = function (r: number, g: number, b: number): Lab {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(
    0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
  );
  const m = Math.cbrt(
    0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
  );
  const s = Math.cbrt(
    0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb
  );
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
};

const parseHex = function (hex: string): [number, number, number] {
  const value = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/**
 * Returns a function that takes a pixel as stored in a frame (0xAABBGGRR)
 * and returns the same pixel with the nearest palette color. Fully
 * transparent pixels are returned as they are. Answers are remembered, so a
 * sprite with few colors is converted quickly.
 */
export const createPixelConverter = function (
  palette: string[]
): (pixel: number) => number {
  const colors = palette.map((hex) => {
    const [r, g, b] = parseHex(hex);
    return { lab: rgbToOklab(r, g, b), bgr: (b << 16) | (g << 8) | r };
  });
  const cache = new Map<number, number>();

  return function (pixel: number): number {
    const alpha = pixel >>> 24;
    if (alpha === 0 || colors.length === 0) {
      return pixel;
    }
    const bgr = pixel & 0xffffff;
    let nearest = cache.get(bgr);
    if (nearest === undefined) {
      const lab = rgbToOklab(bgr & 255, (bgr >> 8) & 255, (bgr >> 16) & 255);
      let best = Infinity;
      nearest = colors[0].bgr;
      for (const color of colors) {
        const dl = (lab[0] - color.lab[0]) * LIGHTNESS_WEIGHT;
        const da = lab[1] - color.lab[1];
        const db = lab[2] - color.lab[2];
        const distance = dl * dl + da * da + db * db;
        if (distance < best) {
          best = distance;
          nearest = color.bgr;
        }
      }
      cache.set(bgr, nearest);
    }
    return ((alpha << 24) | nearest) >>> 0;
  };
};

/** The part of a frame the conversion needs. */
export type ConvertibleFrame = {
  getPixels(): Uint32Array;
  setPixels(pixels: Uint32Array): void;
};

/** Converts the frame's pixels in place. Returns how many pixels changed. */
export const convertFrameToPalette = function (
  frame: ConvertibleFrame,
  convert: (pixel: number) => number
): number {
  const pixels = frame.getPixels();
  let changed = 0;
  for (let i = 0; i < pixels.length; i++) {
    const converted = convert(pixels[i]);
    if (converted !== pixels[i]) {
      pixels[i] = converted;
      changed++;
    }
  }
  if (changed > 0) {
    frame.setPixels(pixels);
  }
  return changed;
};
